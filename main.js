const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  // 创建浏览器窗口
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    icon: path.join(__dirname, 'assets/icon.png'),
    title: '录音转写工具 🎤📝'
  });

  // 加载应用的 index.html
  mainWindow.loadFile('index.html');

  // 开发模式下打开开发者工具
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  // 当窗口被关闭时触发
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Electron 初始化完成并准备创建浏览器窗口时调用
app.whenReady().then(createWindow);

// 当所有窗口都被关闭时退出应用
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// IPC 处理程序

// 选择音频文件
ipcMain.handle('select-audio-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      {
        name: '音频文件',
        extensions: ['wav', 'mp3', 'flac', 'm4a', 'aac']
      },
      {
        name: '所有文件',
        extensions: ['*']
      }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// 保存转写结果
ipcMain.handle('save-transcription', async (event, content) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `transcription_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.txt`,
    filters: [
      {
        name: '文本文件',
        extensions: ['txt']
      },
      {
        name: '所有文件',
        extensions: ['*']
      }
    ]
  });

  if (!result.canceled && result.filePath) {
    try {
      fs.writeFileSync(result.filePath, content, 'utf8');
      return { success: true, path: result.filePath };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  return { success: false, error: '用户取消保存' };
});

// 创建音频目录
ipcMain.handle('ensure-audio-directory', async () => {
  const audioDir = path.join(__dirname, 'audio');
  try {
    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }
    return { success: true, path: audioDir };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 获取应用路径
ipcMain.handle('get-app-path', () => {
  return __dirname;
});