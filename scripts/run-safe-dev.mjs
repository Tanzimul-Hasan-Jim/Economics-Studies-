import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import nextEnv from "@next/env"
import { sanitizeDevelopmentEnvironment, assertLoopbackDatabaseUrls } from "./safe-dev-env.mjs"

nextEnv.loadEnvConfig(process.cwd(), true)
const childEnv = sanitizeDevelopmentEnvironment({ ...process.env })
assertLoopbackDatabaseUrls(childEnv)

const nextCli = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url))
const child = spawn(process.execPath, [nextCli, "dev", "--hostname", "127.0.0.1", "--port", "3000"], {
  cwd: process.cwd(),
  env: childEnv,
  stdio: "inherit",
  windowsHide: true,
})

child.on("error", (error) => {
  console.error("Could not start the safe development server:", error.message)
  process.exitCode = 1
})
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0)
})
