// Electron entry for UI tests: isolated userData, built renderer (dist/), then the real main process.
const { app, Notification, dialog, Menu } = require('electron')
const path = require('path')

app.setPath('userData', process.env.OTDO_TEST_USER_DATA)
Object.defineProperty(app, 'isPackaged', { get: () => true })

// Record notifications instead of showing them on the tester's desktop (read via otdo.notifications()).
global.__otdoNotifications = []
Notification.prototype.show = function show() {
  global.__otdoNotifications.push({ title: this.title, subtitle: this.subtitle, body: this.body })
}

// File dialogs answer from global.__otdoDialog (set via otdo.dialogAnswer()); never open a real one.
global.__otdoDialog = null
dialog.showSaveDialog = async () => (global.__otdoDialog ? { canceled: false, filePath: global.__otdoDialog } : { canceled: true })
dialog.showOpenDialog = async () => (global.__otdoDialog ? { canceled: false, filePaths: [global.__otdoDialog] } : { canceled: true, filePaths: [] })

// Native context menus can't be driven by automation: keep the last popped-up menu (otdo.menu / otdo.clickMenu).
global.__otdoMenu = null
Menu.prototype.popup = function popup() { global.__otdoMenu = this }

require(path.join(__dirname, '../../electron/main.js'))
