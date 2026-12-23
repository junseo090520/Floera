import { drawItem } from '../accessories/accessories.js';
import { CREW, GIFT, SACK } from '../config.js';
import { drawSack } from '../foliage/sackPainter.js';

const isAccessory = (load) => Boolean(load.accessory);

// 쓰레기차가 가져갈 짐. 자루는 언제나, 눈사람 장식은 겨울이 아닐 때만 가져간다.
// 자루와 장식을 같은 방법으로 다룰 수 있게, 위치는 모두 바닥에 닿는 점으로 나타낸다.
export class Cargo {
  constructor(sacks, gifts) {
    this.sacks = sacks;
    this.gifts = gifts;
    this.isWinter = true;
  }

  get isEmpty() {
    return this.sacks.isEmpty && (this.isWinter || this.gifts.items.length === 0);
  }

  listReady() {
    const accessories = this.isWinter ? [] : this.gifts.listRestingItems();
    return [...this.sacks.listReady(), ...accessories];
  }

  take(load) {
    if (isAccessory(load)) this.gifts.takeItem(load);
    else this.sacks.take(load);
  }

  scaleOf(load) {
    return isAccessory(load) ? 1 : this.sacks.sizeOf(load);
  }

  halfWidth(load) {
    return isAccessory(load) ? GIFT.itemSize : (SACK.width / 2) * this.sacks.sizeOf(load);
  }

  bottomOf(load) {
    return isAccessory(load) ? load.y + GIFT.itemSize : load.y;
  }

  // 들거나 던질 때의 크기는 자루를 기준으로 정해져 있다. 장식은 작아서 덜 줄인다.
  fit(load, scale) {
    return isAccessory(load) ? scale * CREW.accessoryFit : scale;
  }

  draw(context, load, { x, y, scale }) {
    if (!isAccessory(load)) {
      drawSack(context, { ...load, x, y, time: SACK.appearSeconds }, scale, () => {});
      return;
    }
    context.save();
    context.translate(x, y - GIFT.itemSize * scale);
    drawItem(context, load.accessory, GIFT.itemSize * scale);
    context.restore();
  }
}
