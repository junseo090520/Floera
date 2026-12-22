import { CURSOR } from './config.js';
import { clamp } from './random.js';

// 커서의 위치와 속도를 추적하고, 주변 입자에 줄 힘을 계산한다.
export class Cursor {
  constructor() {
    this.present = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.lastMove = 0;
  }

  move(position, now) {
    if (!position) {
      this.present = false;
      this.stop();
      return;
    }
    const elapsed = (now - this.lastMove) / 1000;
    if (this.present && elapsed > 0 && elapsed < CURSOR.idleAfter * 2) {
      const limit = CURSOR.maxSpeed;
      this.vx = (this.vx + clamp((position.x - this.x) / elapsed, -limit, limit)) / 2;
      this.vy = (this.vy + clamp((position.y - this.y) / elapsed, -limit, limit)) / 2;
      this.speed = Math.hypot(this.vx, this.vy);
    }
    this.present = true;
    this.x = position.x;
    this.y = position.y;
    this.lastMove = now;
  }

  stop() {
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
  }

  update(now) {
    if (this.speed > 0 && now - this.lastMove > CURSOR.idleAfter * 1000) this.stop();
  }

  // 빠르게 움직일수록 더 넓은 범위에 바람을 일으킨다.
  get reach() {
    const ratio = Math.min(1, this.speed / CURSOR.fastSpeed);
    return CURSOR.radius + (CURSOR.fastRadius - CURSOR.radius) * ratio;
  }

  applyTo(particle, dt, reach) {
    const dx = particle.x - this.x;
    const dy = particle.y - this.y;
    if (Math.abs(dx) > reach || Math.abs(dy) > reach) return;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance > reach) return;
    const influence = 1 - distance / reach;
    const push = CURSOR.pushForce * influence * dt;
    const drag = Math.min(1, CURSOR.dragForce * influence * dt);
    particle.vx += (dx / distance) * push + this.vx * drag;
    particle.vy += (dy / distance) * push + this.vy * drag;
  }
}
