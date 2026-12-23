// Windows 바탕화면(explorer.exe)과의 연동. Electron API로 할 수 없는 작업만 Win32 API로 처리한다.
//  - 오버레이를 "바탕화면 바로 위, 일반 창 아래"에 배치
//  - 특정 지점에 바탕화면이 보이는지 확인
//  - 바탕화면 아이콘의 위치 읽기 (아이콘을 수정하지 않음)
//  - 열려 있는 창의 위치 읽기 (제목이나 내용은 읽지 않음)
const koffi = require('koffi');

const user32 = koffi.load('user32.dll');
const kernel32 = koffi.load('kernel32.dll');
const dwmapi = koffi.load('dwmapi.dll');

koffi.struct('POINT', { x: 'int32', y: 'int32' });

// HWND는 하위 32비트만 유효하므로 intptr_t(숫자)로 다룬다.
const FindWindowExW = user32.func('intptr_t __stdcall FindWindowExW(intptr_t parent, intptr_t after, str16 className, str16 title)');
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr_t hwnd, void *buffer, int length)');
const GetWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint command)');
const GetAncestor = user32.func('intptr_t __stdcall GetAncestor(intptr_t hwnd, uint flags)');
const GetAsyncKeyState = user32.func('int16 __stdcall GetAsyncKeyState(int key)');
const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()');
const IsWindowVisible = user32.func('int __stdcall IsWindowVisible(intptr_t hwnd)');
const SetWindowPos = user32.func('int __stdcall SetWindowPos(intptr_t hwnd, intptr_t after, int x, int y, int w, int h, uint flags)');
const WindowFromPoint = user32.func('intptr_t __stdcall WindowFromPoint(POINT point)');
const ClientToScreen = user32.func('int __stdcall ClientToScreen(intptr_t hwnd, _Inout_ POINT *point)');
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32 *processId)');
const SendMessageTimeoutW = user32.func('intptr_t __stdcall SendMessageTimeoutW(intptr_t hwnd, uint message, uintptr_t wParam, intptr_t lParam, uint flags, uint timeout, _Out_ uintptr_t *result)');
const IsIconic = user32.func('int __stdcall IsIconic(intptr_t hwnd)');
const GetWindowLongW = user32.func('int32 __stdcall GetWindowLongW(intptr_t hwnd, int index)');
const GetWindowTextLengthW = user32.func('int __stdcall GetWindowTextLengthW(intptr_t hwnd)');
const DwmGetWindowAttribute = dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32 attribute, void *value, uint32 size)');
const OpenProcess = kernel32.func('intptr_t __stdcall OpenProcess(uint32 access, int inherit, uint32 processId)');
const CloseHandle = kernel32.func('int __stdcall CloseHandle(intptr_t handle)');
const VirtualAllocEx = kernel32.func('intptr_t __stdcall VirtualAllocEx(intptr_t process, intptr_t address, uintptr_t size, uint32 type, uint32 protect)');
const VirtualFreeEx = kernel32.func('int __stdcall VirtualFreeEx(intptr_t process, intptr_t address, uintptr_t size, uint32 type)');
const ReadProcessMemory = kernel32.func('int __stdcall ReadProcessMemory(intptr_t process, intptr_t address, void *buffer, uintptr_t size, void *read)');
const WriteProcessMemory = kernel32.func('int __stdcall WriteProcessMemory(intptr_t process, intptr_t address, const void *buffer, uintptr_t size, void *written)');

const GW_HWNDNEXT = 2;
const GW_HWNDPREV = 3;
const GA_ROOT = 2;
const HWND_TOP = 0;
const SWP_KEEP_BOUNDS_NO_ACTIVATE = 0x0001 | 0x0002 | 0x0010; // NOSIZE | NOMOVE | NOACTIVATE
const LVM_GETITEMCOUNT = 0x1004;
const LVM_GETITEMRECT = 0x100e;
const VK_LBUTTON = 0x01;
const LVIR_BOUNDS = 0;
const LVIR_ICON = 1;
const SMTO_ABORTIFHUNG = 0x0002;
const MESSAGE_TIMEOUT_MS = 100;
const PROCESS_VM_ACCESS = 0x0008 | 0x0010 | 0x0020; // OPERATION | READ | WRITE
const MEM_COMMIT_RESERVE = 0x3000;
const MEM_RELEASE = 0x8000;
const PAGE_READWRITE = 0x04;
const RECT_SIZE = 16;
const GWL_EXSTYLE = -20;
// 클릭이 통과하는 창, 도구 창, 활성화되지 않는 창은 다른 앱의 오버레이나 알림이다.
const WS_EX_OVERLAY = 0x20 | 0x80 | 0x08000000;
const DWMWA_EXTENDED_FRAME_BOUNDS = 9;
const DWMWA_CLOAKED = 14;
const CLASS_NAME_LENGTH = 64;
const DESKTOP_ROOT_CLASSES = ['Progman', 'WorkerW'];

const classNameBuffer = Buffer.alloc(CLASS_NAME_LENGTH * 2);

function getClassName(hwnd) {
  const length = GetClassNameW(hwnd, classNameBuffer, CLASS_NAME_LENGTH);
  return classNameBuffer.toString('utf16le', 0, length * 2);
}

const attributeBuffer = Buffer.alloc(RECT_SIZE);

const toHwnd = (browserWindow) => browserWindow.getNativeWindowHandle().readUInt32LE(0);

// 아이콘 목록(SHELLDLL_DefView)을 가진 창은 Windows 버전과 배경 설정에 따라 Progman 또는 WorkerW이다.
function findDesktop() {
  for (const className of DESKTOP_ROOT_CLASSES) {
    let root = 0;
    while ((root = FindWindowExW(0, root, className, null))) {
      const view = FindWindowExW(root, 0, 'SHELLDLL_DefView', null);
      if (view) return { root, iconList: FindWindowExW(view, 0, 'SysListView32', null) };
    }
  }
  return null;
}

// 오버레이가 이미 바탕화면 바로 위에 있으면 아무것도 하지 않는다.
function placeAboveDesktop(browserWindows) {
  const desktop = findDesktop();
  if (!desktop) return;
  const misplaced = new Set(browserWindows.map(toHwnd));
  let above = desktop.root;
  while ((above = GetWindow(above, GW_HWNDPREV))) {
    if (misplaced.delete(above)) continue;
    if (IsWindowVisible(above)) break;
  }
  for (const hwnd of misplaced) {
    const insertAfter = GetWindow(desktop.root, GW_HWNDPREV) || HWND_TOP;
    if (insertAfter !== hwnd) SetWindowPos(hwnd, insertAfter, 0, 0, 0, 0, SWP_KEEP_BOUNDS_NO_ACTIVATE);
  }
}

// 물리 픽셀 좌표에서 가장 위에 보이는 것이 바탕화면(또는 오버레이)인지 확인한다.
function isDesktopAt(point, overlayHwnds) {
  const root = GetAncestor(WindowFromPoint(point), GA_ROOT);
  return overlayHwnds.includes(root) || DESKTOP_ROOT_CLASSES.includes(getClassName(root));
}

// 화면에 보이는 일반 창인지 확인한다. 다른 가상 데스크톱의 창이나 잠든 앱은 보이지 않게 가려져(cloaked) 있다.
function isAppWindow(hwnd) {
  if (!IsWindowVisible(hwnd) || IsIconic(hwnd) || GetWindowTextLengthW(hwnd) === 0) return false;
  if (GetWindowLongW(hwnd, GWL_EXSTYLE) & WS_EX_OVERLAY) return false;
  if (DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, attributeBuffer, 4) !== 0 || attributeBuffer.readInt32LE(0) !== 0) return false;
  return !DESKTOP_ROOT_CLASSES.includes(getClassName(hwnd));
}

// 열려 있는 창의 테두리를 물리 픽셀 좌표로 반환한다. 그림자는 포함하지 않는다.
function readWindows(ignoredHwnds) {
  const windows = [];
  for (let hwnd = FindWindowExW(0, 0, null, null); hwnd; hwnd = GetWindow(hwnd, GW_HWNDNEXT)) {
    if (ignoredHwnds.includes(hwnd) || !isAppWindow(hwnd)) continue;
    if (DwmGetWindowAttribute(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, attributeBuffer, RECT_SIZE) !== 0) continue;
    const x = attributeBuffer.readInt32LE(0);
    const y = attributeBuffer.readInt32LE(4);
    windows.push({ id: hwnd, x, y, width: attributeBuffer.readInt32LE(8) - x, height: attributeBuffer.readInt32LE(12) - y });
  }
  return windows;
}

// 마우스 왼쪽 버튼이 눌려 있는지만 확인한다.
const isMouseDown = () => (GetAsyncKeyState(VK_LBUTTON) & 0x8000) !== 0;

const isDesktopFocused = () => DESKTOP_ROOT_CLASSES.includes(getClassName(GetForegroundWindow()));

// 응답하지 않으면 null을 반환한다.
function sendMessage(hwnd, message, wParam, lParam) {
  const result = [0];
  const succeeded = SendMessageTimeoutW(hwnd, message, wParam, lParam, SMTO_ABORTIFHUNG, MESSAGE_TIMEOUT_MS, result);
  return succeeded ? Number(result[0]) : null;
}

// 아이콘의 그림 영역(image)과 이름까지 포함해 클릭되는 영역(bounds)을 물리 픽셀 화면 좌표로 반환한다.
// 아이콘이 숨겨져 있으면 빈 배열이고, explorer.exe가 바빠서 읽지 못했으면 null이다.
// 목록은 explorer.exe가 소유하므로, 결과를 받을 16바이트 버퍼를 그 프로세스에 잠시 할당한다.
function readIcons() {
  const iconList = findDesktop()?.iconList;
  if (!iconList) return null;
  if (!IsWindowVisible(iconList)) return [];
  const count = sendMessage(iconList, LVM_GETITEMCOUNT, 0, 0);
  if (count === null) return null;
  if (count === 0) return [];

  const processId = [0];
  GetWindowThreadProcessId(iconList, processId);
  const process = OpenProcess(PROCESS_VM_ACCESS, 0, processId[0]);
  if (!process) return null;
  const remoteRect = VirtualAllocEx(process, 0, RECT_SIZE, MEM_COMMIT_RESERVE, PAGE_READWRITE);
  const icons = [];
  try {
    if (!remoteRect) return null;
    const origin = { x: 0, y: 0 };
    ClientToScreen(iconList, origin);
    const buffer = Buffer.alloc(RECT_SIZE);
    const readRect = (index, part) => {
      buffer.writeInt32LE(part, 0);
      if (!WriteProcessMemory(process, remoteRect, buffer, RECT_SIZE, null)) return null;
      if (!sendMessage(iconList, LVM_GETITEMRECT, index, remoteRect)) return null;
      if (!ReadProcessMemory(process, remoteRect, buffer, RECT_SIZE, null)) return null;
      const left = buffer.readInt32LE(0);
      const top = buffer.readInt32LE(4);
      return {
        x: origin.x + left,
        y: origin.y + top,
        width: buffer.readInt32LE(8) - left,
        height: buffer.readInt32LE(12) - top,
      };
    };
    for (let index = 0; index < count; index++) {
      const cell = readRect(index, LVIR_ICON);
      const bounds = readRect(index, LVIR_BOUNDS);
      // 일부만 읽으면 나머지 아이콘이 없어진 것으로 보이므로 전체를 실패로 처리한다.
      if (!cell || !bounds) return null;
      // LVIR_ICON의 폭은 격자 칸의 폭이다. 아이콘 그림은 정사각형이며 칸의 가운데에 있다.
      const size = Math.min(cell.width, cell.height);
      const image = { x: cell.x + (cell.width - size) / 2, y: cell.y, width: size, height: cell.height };
      icons.push({ id: index, image, bounds });
    }
  } finally {
    if (remoteRect) VirtualFreeEx(process, remoteRect, 0, MEM_RELEASE);
    CloseHandle(process);
  }
  return icons;
}

module.exports = { toHwnd, placeAboveDesktop, isDesktopAt, isDesktopFocused, isMouseDown, readIcons, readWindows };
