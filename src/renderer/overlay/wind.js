import { WIND } from './config.js';
import { randomBetween } from './random.js';

// 세기와 방향이 천천히 변하는 바람
export class Wind {
  constructor() {
    this.time = randomBetween(0, 1000);
    this.speed = 0;
  }

  update(dt, strengthPercent) {
    this.time += dt;
    let wave = 0;
    for (const [frequency, weight] of WIND.waves) wave += Math.sin(this.time * frequency * Math.PI * 2) * weight;
    this.speed = wave * WIND.maxSpeed * (strengthPercent / 100);
  }
}
