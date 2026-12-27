import { join } from 'node:path'
import { app, BrowserWindow, session } from 'electron'
import { closeDatabase, initDatabase } from './db'
import { registerIpcHandlers } from './ipc'

let mainWindow: BrowserWindow | null = null

function setupProductionCsp(): void {
  if (!app.isPackaged) {
    return
  }

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'"
        ]
      }
    })
  })
}


function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    show: false,
    autoHideMenuBar: true,
    title: 'EMAROA POS',
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  })
  //  window.webContents.openDevTools()

  // Bloquea la apertura de ventanas emergentes no autorizadas desde el Renderer.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  // Evita navegaciones inesperadas fuera del bundle local de la app.
  window.webContents.on('will-navigate', (event, targetUrl) => {
    const devServerUrl = process.env['ELECTRON_RENDERER_URL']
    if (devServerUrl && targetUrl.startsWith(devServerUrl)) {
      return
    }
    if (targetUrl.startsWith('file://')) {
      return
    }
    event.preventDefault()
  })

  window.on('ready-to-show', () => {
    window.show()
  })

  window.on('closed', () => {
    mainWindow = null
  })

  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(devServerUrl)
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return window
}

const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) {
      return
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    }
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.emaroa.pos')
    }

    setupProductionCsp()
    initDatabase()
    registerIpcHandlers()
    mainWindow = createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow()
      }
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  app.on('will-quit', () => {
    closeDatabase()
  })
}
