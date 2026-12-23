import { GUARD } from './config.js';

// 장면이 제때 그려지는지 지켜보고, 느린 PC에서는 단계를 올려 부담을 줄인다.
// 한동안 여유가 있으면 한 단계씩 되돌려 본다.
export class PerformanceGuard {
  constructor(onChange) {
    this.onChange = onChange;
    this.level = 0;
    this.recoverySeconds = GUARD.recoverySeconds;
    this.restart();
  }

  get limits() {
    return GUARD.levels[this.level];
  }

  // 시작하거나 설정이 바뀐 직후의 일시적인 지연은 세지 않는다.
  restart() {
    this.ignoredSeconds = GUARD.settleSeconds;
    this.calmSeconds = 0;
    this.clearWindow();
  }

  clearWindow() {
    this.windowSeconds = 0;
    this.frames = 0;
    this.lateFrames = 0;
  }

  // elapsed는 지난 장면에서 걸린 시간, interval은 목표 간격이다. (밀리초)
  record(elapsed, interval) {
    const seconds = elapsed / 1000;
    if (this.ignoredSeconds > 0) {
      this.ignoredSeconds -= seconds;
      return;
    }
    this.windowSeconds += seconds;
    this.frames += 1;
    if (elapsed > interval * GUARD.lateRatio) this.lateFrames += 1;
    if (this.windowSeconds < GUARD.windowSeconds) return;
    const lateShare = this.lateFrames / this.frames;
    this.calmSeconds = lateShare < GUARD.calmShare ? this.calmSeconds + this.windowSeconds : 0;
    this.clearWindow();
    if (lateShare > GUARD.busyShare) this.lower();
    else if (this.level > 0 && this.calmSeconds >= this.recoverySeconds) this.raise();
  }

  lower() {
    if (this.level === GUARD.levels.length - 1) return;
    // 되돌렸다가 다시 느려졌으면 다음에는 더 오래 기다린다.
    if (this.isTrial) this.recoverySeconds = Math.min(GUARD.maxRecoverySeconds, this.recoverySeconds * 2);
    this.isTrial = false;
    this.changeTo(this.level + 1);
  }

  raise() {
    this.isTrial = true;
    this.changeTo(this.level - 1);
  }

  changeTo(level) {
    this.level = level;
    this.restart();
    this.onChange();
  }
}
