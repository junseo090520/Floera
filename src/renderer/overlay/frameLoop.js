import { FRAME } from './config.js';

// 화면 주사율에 맞춰 필요한 만큼만 그리게 한다. 그리지 않는 동안에는 깨어나지 않아 전력을 아낀다.
export class FrameLoop {
  // render(now, dt)는 한 장면을 그리는 함수, getFps()는 지금 필요한 초당 횟수를 알려 주는 함수,
  // guard는 장면이 제때 그려지는지 지켜보는 객체이다.
  constructor(render, getFps, guard) {
    this.guard = guard;
    this.render = render;
    this.getFps = getFps;
    this.isRunning = false;
    this.request = 0;
    this.timer = 0;
    this.lastFrame = 0;
    this.refreshPeriod = 1000 / FRAME.holdingFps;
    this.samples = [];
    this.tick = this.tick.bind(this);
    this.wake = () => { this.request = requestAnimationFrame(this.tick); };
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastFrame = performance.now();
    this.measureRefresh();
    this.guard.restart();
    this.request = requestAnimationFrame(this.tick);
  }

  stop() {
    this.isRunning = false;
    cancelAnimationFrame(this.request);
    clearTimeout(this.timer);
  }

  // 전원을 바꾸거나 모니터를 옮기면 주사율이 달라지므로 다시 잰다.
  measureRefresh() {
    this.samples.length = 0;
    this.previousTick = 0;
  }

  get isMeasuring() {
    return this.samples.length < FRAME.refreshSamples;
  }

  sampleRefresh(now) {
    if (this.previousTick > 0 && now > this.previousTick) this.samples.push(now - this.previousTick);
    this.previousTick = now;
    if (this.isMeasuring) return;
    // 바쁠 때는 주기를 건너뛰어 길게 재지므로, 짧은 쪽 값을 주사율로 본다.
    const sorted = [...this.samples].sort((first, second) => first - second);
    this.refreshPeriod = sorted[Math.floor(sorted.length * FRAME.refreshQuantile)];
  }

  tick(now) {
    if (!this.isRunning) return;
    if (this.isMeasuring) this.sampleRefresh(now);
    // 간격이 들쭉날쭉하면 끊겨 보이므로 주사율의 정수배로 맞춘다.
    const period = this.refreshPeriod;
    const interval = Math.max(1, Math.round(1000 / this.getFps() / period)) * period;
    const elapsed = now - this.lastFrame;
    if (elapsed >= interval - period / 2) {
      this.lastFrame = now;
      // 해상도가 바뀌면 그림이 지워지므로 그리기 전에 판단한다.
      if (!this.isMeasuring) this.guard.record(elapsed, interval);
      this.render(now, Math.min(Math.max(0, elapsed) / 1000, FRAME.maxStep));
    }
    const wait = this.isMeasuring ? 0 : this.lastFrame + interval - period * FRAME.wakeMargin - performance.now();
    if (wait < FRAME.minSleepMs) this.request = requestAnimationFrame(this.tick);
    else this.timer = setTimeout(this.wake, wait);
  }
}
