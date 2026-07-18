import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const frontendDir = fileURLToPath(new URL('../', import.meta.url))
const backendEntry = fileURLToPath(new URL('../mock-backend/server.mjs', import.meta.url))
const viteEntry = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const children = []
let shuttingDown = false

function startNodeScript(scriptPath, args, name) {
  const child = spawn(process.execPath, [scriptPath, ...args], {
    cwd: frontendDir,
    stdio: 'inherit',
    env: process.env,
    windowsHide: false,
  })

  child.on('error', error => {
    console.error(`${name} 启动失败：${error.message}`)
    shutdown(1)
  })

  child.on('exit', code => {
    if (!shuttingDown && code !== null && code !== 0) {
      console.error(`${name} 异常退出，代码：${code}`)
      shutdown(code)
    }
  })

  children.push(child)
  return child
}

async function waitForBackend() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const response = await fetch('http://127.0.0.1:8080/health')
      if (response.ok) return
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error('模拟后端启动超时，请确认 8080 端口未被占用')
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  setTimeout(() => process.exit(code), 200)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

startNodeScript(backendEntry, [], '模拟后端')

try {
  await waitForBackend()
  console.log('模拟后端已就绪：http://127.0.0.1:8080')
  startNodeScript(viteEntry, ['--host', '127.0.0.1', '--port', '5173', '--strictPort'], 'Vue 前端')
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  shutdown(1)
}
