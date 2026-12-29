// PDF小幫手 桌面版：把同一個離線網頁檔包成 Mac／Windows 程式。
// 安全設計：除了程式自己內附的檔案（file:）與記憶體內資料（blob:、data:），所有連線一律取消。
const { app, BrowserWindow, Menu, session } = require('electron');
const path = require('path');

const LOCAL = /^(file|blob|data|devtools):/i;

app.on('web-contents-created', (_e, wc) => {
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) e.preventDefault(); });
  wc.on('will-attach-webview', (e) => e.preventDefault());
});

app.whenReady().then(() => {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !LOCAL.test(d.url) }));
  ses.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  ses.setPermissionCheckHandler(() => false);
  ses.setSpellCheckerEnabled(false);

  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ role: 'appMenu' }] : []),
    { label: '編輯', submenu: [{ role: 'undo', label: '還原' }, { role: 'redo', label: '重做' }, { type: 'separator' }, { role: 'cut', label: '剪下' }, { role: 'copy', label: '拷貝' }, { role: 'paste', label: '貼上' }, { role: 'selectAll', label: '全選' }] },
    { label: '檢視', submenu: [{ role: 'resetZoom', label: '實際大小' }, { role: 'zoomIn', label: '放大' }, { role: 'zoomOut', label: '縮小' }, { type: 'separator' }, { role: 'togglefullscreen', label: '全螢幕' }] },
    { label: '視窗', submenu: [{ role: 'minimize', label: '縮到最小' }, { role: 'close', label: '關閉' }] },
  ]));

  const win = new BrowserWindow({
    width: 1280, height: 880, minWidth: 420, minHeight: 500, title: 'PDF小幫手',
    backgroundColor: '#fdf7e0',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, webviewTag: false },
  });
  win.loadFile(path.join(__dirname, 'app.html'));
});

app.on('window-all-closed', () => app.quit());
