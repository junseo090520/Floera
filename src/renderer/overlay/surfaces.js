import { CURSOR, FIRE, FLOOR, ICON, SURFACE, WINDOW } from './config.js';
import { Ledge } from './ledge.js';
import { randomBetween } from './random.js';
import { SnowBank } from './snowBank.js';
import { isPileActive, SnowPainter } from './snowPainter.js';
import { SnowSurface } from './snowSurface.js';

const iconKey = ({ x, y, width }) => `${Math.round(x)},${Math.round(y)},${Math.round(width)}`;

// 화면 하단, 아이콘, 다른 창의 적설을 관리한다.
export class Surfaces {
  constructor(snowfall) {
    this.snowfall = snowfall;
    this.icons = [];
    this.ledges = [];
    // 바닥 말고 무언가가 앉을 수 있는 면. 아이콘과 창을 합친 것이다.
    this.perches = [];
    this.windowsMovedFor = Infinity;
    this.iconBounds = [];
    this.floor = null;
    // 계절마다 하나씩 있는 잎 더미
    this.leafPiles = [];
    this.painter = new SnowPainter();
    this.disturbedFor = Infinity;
  }

  resize(width, height, ratio) {
    this.height = height;
    this.painter.resize(width, height, ratio);
    this.floor = new SnowBank({ x: 0, baseY: height, width, settings: FLOOR });
    this.setFloorLimit(FLOOR.maxHeight);
  }

  setFloorLimit(maxHeight) {
    this.floor.setMaxHeight(maxHeight);
    this.depositScale = Math.max(1, Math.sqrt(maxHeight / FLOOR.maxHeight));
  }

  // 눈과 잎 가운데 가장 높이 쌓인 표면
  groundAt(x) {
    let top = this.floor.topAt(x);
    for (const pile of this.leafPiles) top = Math.min(top, pile.topAt(x));
    return top;
  }

  // 제자리에 있는 아이콘의 눈은 그대로 두고, 옮긴 아이콘에는 눈이 따라가게 한다.
  setIcons(icons) {
    const previous = new Map(this.icons.map((surface) => [surface.key, surface]));
    this.iconBounds = icons.map(({ bounds }) => bounds);
    const takeSame = ({ image }) => {
      const surface = previous.get(iconKey(image));
      previous.delete(surface?.key);
      return surface;
    };
    // 옮긴 아이콘을 찾기 전에, 제자리에 있는 아이콘부터 모두 짝지어 둔다.
    const matched = icons.map(takeSame);
    this.icons = icons.map((icon, index) => {
      const surface = matched[index] ?? this.createIconSurface(icon);
      if (!matched[index]) this.carrySnow(previous, icon, surface);
      surface.id = icon.id;
      return surface;
    });
    for (const surface of previous.values()) this.shakeOff(surface, 1);
    this.perches = [...this.icons, ...this.ledges];
  }

  // 창을 옮기면 눈도 따라가며 일부가 떨어지고, 닫거나 최소화하면 모두 떨어진다.
  setWindows(windows) {
    const previous = new Map(this.ledges.map((ledge) => [ledge.id, ledge]));
    this.ledges = windows.map((bounds) => {
      const ledge = previous.get(bounds.id);
      if (!ledge) return new Ledge(bounds);
      previous.delete(bounds.id);
      const distance = ledge.moveTo(bounds);
      if (distance > 0) this.shed(ledge, Math.min(WINDOW.maxShed, distance * WINDOW.shedPerPixel), WINDOW.maxFlakesPerMove);
      return ledge;
    });
    for (const ledge of previous.values()) {
      this.shed(ledge, 1, WINDOW.maxFlakesOnClose);
      ledge.picture?.close();
    }
    this.perches = [...this.icons, ...this.ledges];
    this.windowsMovedFor = 0;
  }

  // 창 위의 눈을 ratio만큼 덜어 내 눈송이로 떨어뜨린다. 덜어 낸 만큼 바닥에 쌓인다.
  shed(ledge, ratio, maxFlakes) {
    const area = ledge.area * ratio;
    const count = Math.min(maxFlakes, Math.ceil(area / WINDOW.areaPerFlake));
    for (let index = 0; index < count; index++) {
      const x = randomBetween(ledge.x, ledge.x + ledge.width);
      this.snowfall.addLoose(x, ledge.topAt(x) - 1, randomBetween(-25, 25), randomBetween(-20, 30), area / count);
    }
    for (let index = 0; index < ledge.heights.length; index++) ledge.heights[index] *= 1 - ratio;
  }

  // 위에서 내려오며 이번 프레임에 닿은 면을 찾는다. 창과 아이콘 가운데 먼저 닿는 것을 고른다.
  findPerch(x, fromY, toY) {
    let found = null;
    for (const perch of this.perches) {
      if (!perch.contains(x) || fromY > perch.baseY || toY < perch.baseY) continue;
      if (!found || perch.baseY < found.baseY) found = perch;
    }
    return found;
  }

  createIconSurface({ image }) {
    const surface = new SnowSurface({
      x: image.x + ICON.sideInset,
      baseY: image.y + ICON.topInset,
      width: image.width - ICON.sideInset * 2,
      rounded: true,
      settings: ICON,
    });
    surface.key = iconKey(image);
    return surface;
  }

  // 옮기는 동안 흔들려 일부는 떨어지고 나머지는 새 자리로 함께 간다.
  carrySnow(previous, { id }, surface) {
    const source = [...previous.values()].find((other) => other.id === id && other.heights.length === surface.heights.length);
    if (!source) return;
    previous.delete(source.key);
    this.shakeOff(source, 1 - ICON.carriedRatio);
    for (let index = 0; index < surface.heights.length; index++) {
      surface.heights[index] = source.heights[index] * ICON.carriedRatio;
    }
  }

  shakeOff(surface, ratio) {
    const count = Math.round(surface.peak * 2 * ratio);
    this.snowfall.burst(surface.x + surface.width / 2, surface.baseY - surface.peak, count, 60);
  }

  isOverIcon(x, y) {
    return this.iconBounds.some((rect) => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height);
  }

  // 아이콘의 이 지점이 쌓인 눈에 덮여 보이지 않는지 확인한다. 불로 녹은 구멍으로 보이는 곳은 제외한다.
  isBuriedIcon(x, y) {
    return this.isOverIcon(x, y) && y > this.floor.topAt(x) && !this.floor.isHollowAt(x, y);
  }

  // 눈송이가 이번 프레임에 표면에 닿았으면 쌓고 true를 반환한다.
  land(flake, previousY, area) {
    if (flake.landsOnIcons) {
      for (const icon of this.perches) {
        if (!icon.contains(flake.x)) continue;
        const top = icon.topAt(flake.x);
        if (previousY > top || flake.y < top) continue;
        if (this.icons.includes(icon) && icon.isFullAt(flake.x) && Math.random() < ICON.slideChance) this.slideOff(icon, flake.x);
        else icon.deposit(flake.x, area / this.depositScale);
        return true;
      }
    }
    if (flake.x < 0 || flake.x > this.floor.width || flake.y < this.floor.topAt(flake.x)) return false;
    this.floor.deposit(flake.x, area);
    return true;
  }

  // 아이콘에 눈이 가득 차면 가까운 가장자리로 덩어리가 흘러내린다.
  slideOff(icon, x) {
    const toLeft = x < icon.x + icon.width / 2;
    const edge = toLeft ? icon.x : icon.x + icon.width;
    icon.remove(edge, icon.width * 0.45, ICON.maxHeight * 0.6);
    for (let index = 0; index < 6; index++) {
      this.snowfall.addLoose(edge + randomBetween(-3, 3), icon.baseY - randomBetween(0, 4), (toLeft ? -1 : 1) * randomBetween(5, 30), randomBetween(10, 50));
    }
  }

  // 쌓인 눈을 원 모양으로 녹이고, 녹은 면적을 반환한다.
  carveFloor(x, y, radius) {
    const melted = this.floor.carve(x, y, radius);
    if (melted > 0) this.disturbedFor = 0;
    return melted;
  }

  meltIcons(x, y, dt) {
    let melted = 0;
    for (const icon of this.perches) melted += icon.meltAround(x, y, FIRE.radius, FIRE.iconMeltSpeed, dt);
    return melted;
  }

  update(dt, { settings, cursor, wind, snowing }) {
    const floorLimit = (this.height * settings.snowDepth) / 100;
    if (floorLimit !== this.floor.maxHeight) this.setFloorLimit(floorLimit);
    this.disturbedFor += dt;
    this.floor.update(dt);
    this.releasePuffs();
    this.windowsMovedFor += dt;
    for (const icon of this.perches) icon.update(dt);
    if (!snowing) {
      this.floor.melt(SURFACE.meltSpeed * dt * Math.max(1, this.floor.peak / FLOOR.maxHeight));
      for (const icon of this.perches) icon.melt(SURFACE.meltSpeed * dt);
    }
    // 불이 켜져 있으면 눈을 흩날리는 대신 녹인다.
    if (!settings.fireEnabled && cursor.present && cursor.speed > CURSOR.scatterSpeed) this.scatter(dt, cursor);
    this.erode(dt, wind.speed);
  }

  // 무너진 자리에서 눈가루가 피어오른다.
  releasePuffs() {
    for (const { x, y } of this.floor.puffs) {
      this.snowfall.addLoose(x, y - 2, randomBetween(-45, 45), -randomBetween(20, 90));
    }
    this.floor.puffs.length = 0;
  }

  // 커서가 빠르게 스치면 쌓인 눈이 진행 방향으로 흩날린다.
  scatter(dt, cursor) {
    const surfaces = [this.floor, ...this.perches];
    for (const surface of surfaces) {
      const { x, y } = cursor;
      if (x < surface.x - 4 || x > surface.x + surface.width + 4 || surface.heightAt(x) < 0.5) continue;
      if (Math.abs(y - surface.topAt(x)) > CURSOR.scatterRadius) continue;
      const depth = CURSOR.scatterRate * dt * Math.min(3, cursor.speed / CURSOR.scatterSpeed);
      const removed = surface.remove(x, CURSOR.scatterRadius, depth);
      if (surface === this.floor) this.disturbedFor = 0;
      const count = Math.min(8, Math.ceil(removed / 14));
      for (let index = 0; index < count; index++) {
        this.snowfall.addLoose(
          x + randomBetween(-CURSOR.scatterRadius, CURSOR.scatterRadius) / 2,
          surface.topAt(x) - 2,
          cursor.vx * randomBetween(0.1, 0.4) + randomBetween(-40, 40),
          cursor.vy * 0.1 - randomBetween(40, 150),
          removed / count,
        );
      }
    }
  }

  // 강한 바람은 쌓인 눈의 표면을 조금씩 날려 보낸다.
  erode(dt, windSpeed) {
    const strength = Math.abs(windSpeed) - SURFACE.erosionWindSpeed;
    if (strength <= 0 || Math.random() > strength * SURFACE.erosionPerSecond * dt * 10) return;
    const x = randomBetween(0, this.floor.width);
    if (this.floor.heightAt(x) < FLOOR.minErosionHeight) return;
    const removed = this.floor.remove(x, 10, 0.8);
    this.snowfall.addLoose(x, this.floor.topAt(x) - 2, windSpeed, randomBetween(-70, -20), removed);
  }

  draw(context) {
    for (const ledge of this.ledges) this.painter.drawLedge(context, ledge);
    this.painter.drawBank(context, this.floor, isPileActive(this.floor, this.disturbedFor));
    for (const icon of this.icons) {
      const isBuried = this.floor.topAt(icon.x + icon.width / 2) < icon.baseY;
      if (!isBuried) this.painter.drawCap(context, icon);
    }
  }

  get isEmpty() {
    return this.floor.peak < 0.4 && this.perches.every(({ peak }) => peak < 0.4);
  }
}
