import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto"
import { spawn } from "node:child_process"
import { closeSync, createWriteStream, fsyncSync, fstatSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs"
import { once } from "node:events"
import { resolve } from "node:path"

const format = "BDEPG1"
const mode = process.argv[2]
const configuredBackupPath = process.env.BACKUP_PATH?.trim()
const backupPath = configuredBackupPath ? resolve(configuredBackupPath) : ""
const key = Buffer.from(process.env.BACKUP_KEY_BASE64 || "", "base64")
if (!backupPath || key.length !== 32) throw new Error("Set BACKUP_PATH and a 32-byte BACKUP_KEY_BASE64 in the current process environment.")

function postgresEnvironment(databaseUrl) {
  const url = new URL(databaseUrl)
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") throw new Error("DATABASE_URL must be a PostgreSQL URL.")
  return {
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGSSLMODE: url.searchParams.get("sslmode") || "require",
  }
}

async function writeChunk(stream, chunk) {
  if (chunk.length && !stream.write(chunk)) await once(stream, "drain")
}

function runChild(command, args, env) {
  const child = spawn(command, args, { env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "pipe"], windowsHide: true })
  let errorOutput = ""
  child.stderr.on("data", (chunk) => { errorOutput = (errorOutput + chunk.toString()).slice(-2000) })
  child.stdin.on("error", (error) => { errorOutput = (errorOutput + `\nstdin: ${error.message}`).slice(-2000) })
  return { child, get errorOutput() { return errorOutput } }
}

function decryptBackup(path) {
  const encrypted = readFileSync(path)
  if (encrypted.length < format.length + 12 + 16 || encrypted.subarray(0, format.length).toString() !== format) throw new Error("Backup file format is invalid.")
  const iv = encrypted.subarray(format.length, format.length + 12)
  const tag = encrypted.subarray(encrypted.length - 16)
  const decipher = createDecipheriv("aes-256-gcm", key, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(encrypted.subarray(format.length + 12, encrypted.length - 16)), decipher.final()])
}

function writeTemporaryArchive(path, dump) {
  const fd = openSync(path, "wx", 0o600)
  try {
    writeSync(fd, dump)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

function removeTemporaryArchive(path) {
  let fd
  try {
    fd = openSync(path, "r+")
    const size = fstatSync(fd).size
    const zeroes = Buffer.alloc(64 * 1024)
    for (let offset = 0; offset < size;) {
      const count = Math.min(zeroes.length, size - offset)
      writeSync(fd, zeroes, 0, count, offset)
      offset += count
    }
    fsyncSync(fd)
  } catch (error) {
    if (error.code !== "ENOENT") throw error
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
  try { unlinkSync(path) } catch (error) { if (error.code !== "ENOENT") throw error }
}

if (mode === "backup") {
  const pgDump = process.env.PG_DUMP_PATH
  if (!pgDump || !process.env.DATABASE_URL) throw new Error("Set PG_DUMP_PATH and DATABASE_URL for the verified source database.")
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const output = createWriteStream(backupPath, { flags: "wx", mode: 0o600 })
  output.write(Buffer.concat([Buffer.from(format), iv]))
  const processHandle = runChild(pgDump, ["--format=custom", "--no-owner", "--no-acl"], postgresEnvironment(process.env.DATABASE_URL))
  const { child } = processHandle
  try {
    for await (const chunk of child.stdout) await writeChunk(output, cipher.update(chunk))
    const result = await new Promise((resolveExit, reject) => {
      child.once("error", reject)
      child.once("close", (code) => resolveExit(code))
    })
    if (result !== 0) throw new Error(`pg_dump failed with exit ${result}; ${processHandle.errorOutput}`)
    await writeChunk(output, cipher.final())
    await writeChunk(output, cipher.getAuthTag())
    output.end()
    await once(output, "close")
    process.stdout.write(JSON.stringify({ ok: true, path: backupPath, encrypted: true, bytes: output.bytesWritten }) + "\n")
  } catch (error) {
    child.kill()
    output.destroy()
    process.exitCode = 1
    throw error
  }
} else if (mode === "encrypt-file") {
  const inputPath = resolve(process.env.BACKUP_INPUT_PATH || "")
  if (!inputPath) throw new Error("Set BACKUP_INPUT_PATH to the dump file to encrypt.")
  const plaintext = readFileSync(inputPath)
  if (plaintext.subarray(0, 5).toString() !== "PGDMP") throw new Error("Input is not a PostgreSQL custom-format dump.")
  const iv = randomBytes(12)
  const cipher = createCipheriv("aes-256-gcm", key, iv)
  const encrypted = Buffer.concat([Buffer.from(format), iv, cipher.update(plaintext), cipher.final(), cipher.getAuthTag()])
  const output = createWriteStream(backupPath, { flags: "wx", mode: 0o600 })
  output.end(encrypted)
  await once(output, "close")
  process.stdout.write(JSON.stringify({ ok: true, path: backupPath, encrypted: true, bytes: encrypted.length }) + "\n")
} else if (mode === "verify") {
  const pgRestore = process.env.PG_RESTORE_PATH
  if (!pgRestore) throw new Error("Set PG_RESTORE_PATH to verify the encrypted PostgreSQL archive.")
  const dump = decryptBackup(backupPath)
  const tempArchive = `${backupPath}.verify-${randomUUID()}.pgdump`
  try {
    writeTemporaryArchive(tempArchive, dump)
    const processHandle = runChild(pgRestore, ["--list", tempArchive], {})
    const { child } = processHandle
    let listing = ""
    child.stdout.setEncoding("utf8")
    child.stdout.on("data", (chunk) => { listing = (listing + chunk).slice(-500_000) })
    const code = await new Promise((resolveExit, reject) => {
      child.once("error", reject)
      child.once("close", resolveExit)
    })
    if (code !== 0) throw new Error(`pg_restore archive verification failed with exit ${code}; ${processHandle.errorOutput}`)
    const publicTables = [...new Set(listing.split(/\r?\n/).flatMap((line) => {
      const match = line.match(/^\d+;\s+\d+\s+\d+\s+TABLE\s+public\s+(\S+)/)
      return match ? [match[1]] : []
    }))].sort()
    process.stdout.write(JSON.stringify({ ok: true, encryptedSourceAuthenticated: true, archiveTocEntries: listing.split(/\r?\n/).filter((line) => /^\d+;\s/.test(line)).length, publicTableCount: publicTables.length }) + "\n")
  } finally {
    dump.fill(0)
    removeTemporaryArchive(tempArchive)
  }
} else if (mode === "restore") {
  const pgRestore = process.env.PG_RESTORE_PATH
  const psql = process.env.PSQL_PATH
  if (!pgRestore || !psql || !process.env.PGHOST || !process.env.PGPORT || !process.env.PGUSER || !process.env.PGDATABASE) {
    throw new Error("Set PG_RESTORE_PATH, PSQL_PATH and isolated local PGHOST/PGPORT/PGUSER/PGDATABASE values.")
  }
  const restoreHost = process.env.PGHOST.toLowerCase().replace(/^\[|\]$/g, "")
  const restoreDatabase = process.env.PGDATABASE
  if (!["localhost", "127.0.0.1", "::1"].includes(restoreHost)) {
    throw new Error("Refusing restore: target must be an isolated PostgreSQL server on this computer.")
  }
  if (!/(test|restore|qa)/i.test(restoreDatabase)) {
    throw new Error("Refusing restore: target database name must clearly identify a test, restore, or QA database.")
  }
  const dump = decryptBackup(backupPath)
  const tempArchive = `${backupPath}.restore-${randomUUID()}.pgdump`
  const preflight = runChild(psql, ["--no-psqlrc", "--tuples-only", "--no-align", "--set=ON_ERROR_STOP=1", "--dbname", restoreDatabase, "--command", "SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'"], {
    PGHOST: restoreHost,
    PGPORT: process.env.PGPORT,
    PGUSER: process.env.PGUSER,
    PGDATABASE: restoreDatabase,
    PGSSLMODE: "disable",
  })
  let preflightOutput = ""
  preflight.child.stdout.setEncoding("utf8")
  preflight.child.stdout.on("data", (chunk) => { preflightOutput = (preflightOutput + chunk).slice(-2000) })
  const preflightCode = await new Promise((resolveExit, reject) => {
    preflight.child.once("error", reject)
    preflight.child.once("close", resolveExit)
  })
  if (preflightCode !== 0) throw new Error(`Restore preflight failed; ${preflight.errorOutput}`)
  if (Number(preflightOutput.trim()) !== 0) throw new Error("Refusing restore: target database must be empty before recovery.")
  writeTemporaryArchive(tempArchive, dump)
  const processHandle = runChild(pgRestore, ["--no-owner", "--no-acl", "--format=custom", "--file=-", tempArchive], {
    PGHOST: process.env.PGHOST,
    PGPORT: process.env.PGPORT,
    PGUSER: process.env.PGUSER,
    PGDATABASE: restoreDatabase,
    PGSSLMODE: "disable",
  })
  const { child: restore } = processHandle
  const psqlHandle = runChild(psql, ["--no-psqlrc", "--quiet", "--set=ON_ERROR_STOP=1", "--dbname", process.env.PGDATABASE], {
    PGHOST: process.env.PGHOST,
    PGPORT: process.env.PGPORT,
    PGUSER: process.env.PGUSER,
    PGDATABASE: restoreDatabase,
    PGSSLMODE: "disable",
  })
  const apply = psqlHandle.child
  const restoreExit = new Promise((resolveExit, reject) => {
    restore.once("error", reject)
    restore.once("close", resolveExit)
  })
  const applyExit = new Promise((resolveExit, reject) => {
    apply.once("error", reject)
    apply.once("close", resolveExit)
  })
  let applyInputFailed = false
  apply.stdin.on("error", () => { applyInputFailed = true })
  apply.stdout.resume()
  let pending = ""
  let omittedCompatibilityOptions = 0
  const writeSqlLine = async (line) => {
    if (/^ALTER TABLE ONLY .+ ALTER COLUMN .+ SET \(pg_attver=\d+\);$/.test(line.trim())) {
      omittedCompatibilityOptions += 1
      return
    }
    if (applyInputFailed) return
    await writeChunk(apply.stdin, Buffer.from(`${line}\n`))
  }
  try {
    // Stream SQL through psql from a short-lived archive on the backup volume.
    // Its plaintext contents are overwritten and removed in all normal exit paths.
    // Neon-only pg_attver column metadata is omitted for standard PostgreSQL portability.
    for await (const chunk of restore.stdout) {
      pending += chunk.toString("utf8")
      const lines = pending.split("\n")
      pending = lines.pop() || ""
      for (const line of lines) await writeSqlLine(line.replace(/\r$/, ""))
    }
    if (pending) await writeSqlLine(pending.replace(/\r$/, ""))
    apply.stdin.end()
    const [restoreCode, applyCode] = await Promise.all([restoreExit, applyExit])
    if (restoreCode !== 0) throw new Error(`pg_restore failed with exit ${restoreCode}; ${processHandle.errorOutput}`)
    if (applyCode !== 0) throw new Error(`Isolated psql restore failed with exit ${applyCode}; ${psqlHandle.errorOutput}`)
    process.stdout.write(JSON.stringify({ ok: true, restored: true, encryptedSourceAuthenticated: true, omittedNeonOnlyColumnOptions: omittedCompatibilityOptions }) + "\n")
  } catch (error) {
    restore.kill()
    apply.kill()
    throw error
  } finally {
    dump.fill(0)
    removeTemporaryArchive(tempArchive)
  }
} else {
  throw new Error("Usage: node scripts/secure-pg-backup.mjs backup|verify|restore")
}
