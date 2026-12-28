import { commands, documents, project, QuackError, ui, type CommandContext, type OpenTab } from "quack"
import { folder, lineMarks, readReport, reportBase, type Coverage } from "./reports"

const common = ["coverage/lcov.info", "lcov.info", "coverage.info", "coverage.out", "cover.out",
  "coverage/coverage-final.json", "coverage-final.json", "coverage/coverage.out", "coverage.txt", "coverage.lcov"]

async function candidates(ctx: CommandContext, tabs: readonly OpenTab[]): Promise<string[]> {
  // Quick Open excludes ignored build output. Probe common locations directly
  // at the root and above open files, including packages in a monorepo.
  const paths = new Set(common)
  const { items } = await ctx.findFiles("cov")
  for (const path of items) {
    if (/(?:^|\/)(?:lcov\.info|coverage\.info|coverage-final\.json|cover(?:age)?\.(?:out|txt)|[^/]+\.lcov)$/i.test(path)) paths.add(path)
  }
  for (const tab of tabs) {
    for (let dir = folder(tab.path); dir && paths.size < 96; dir = folder(dir.slice(0, -1))) {
      for (const file of common) paths.add(dir + file)
    }
  }
  return [...paths].slice(0, 96)
}

async function read(path: string, signal?: AbortSignal): Promise<string | undefined> {
  try {
    return await project.readFile(path, { signal })
  } catch (e) {
    if (e instanceof QuackError && e.code === "NotFound") return
    throw e
  }
}

async function discover(ctx: CommandContext, paths: string[]): Promise<Coverage> {
  const coverage: Coverage = new Map()
  let size = 0
  let skipped = 0
  for (const path of paths) {
    const text = await read(path, ctx.signal).catch(e => {
      ctx.signal.throwIfAborted()
      if (paths.length === 1 || !(e instanceof QuackError)) throw e
      skipped++
      return undefined
    })
    if (!text) continue
    size += text.length
    if (size > 4 * 1024 * 1024) {
      skipped++
      break
    }
    let module = ""
    if (text.startsWith("mode:")) {
      const dir = reportBase(path)
      const mod = await read(dir + "go.mod", ctx.signal)
      module = /^module\s+(\S+)/m.exec(mod ?? "")?.[1] ?? ""
    }
    try {
      if (!await readReport(coverage, path, text, project.name, module, ctx.signal)) skipped++
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e
      skipped++
    }
  }
  if (skipped) await ui.notify("Skipped unreadable, unsupported or oversized coverage reports", "warning")
  return coverage
}

export function activate(): void {
  let generation = 0
  let coverage: Coverage = new Map()
  const applied = new Set<string>()

  async function mark(path: string, signal?: AbortSignal): Promise<void> {
    const hits = coverage.get(path)
    if (!hits || applied.has(path)) return
    const request = generation
    try {
      const doc = await documents.read(path, { signal })
      // A file may have changed since listTabs or the activation event.
      const saved = await read(path, signal)
      if (request !== generation || saved?.replace(/^\uFEFF/, "") !== doc.text) return
      const marks = await lineMarks(hits, doc.text)
      if (!marks.length || request !== generation) return
      signal?.throwIfAborted()
      await ui.setAnnotations({ path, revision: doc.revision, marks })
      if (request === generation) applied.add(path)
    } catch (e) {
      if (e instanceof QuackError && ["NotFound", "StaleDocument", "TooLarge", "InvalidArgument"].includes(e.code)) return
      throw e
    }
  }

  async function clear(): Promise<void> {
    coverage = new Map()
    applied.clear()
    await ui.setAnnotations(null)
    await ui.setStatus(null)
  }

  async function show(ctx: CommandContext, file?: string): Promise<void> {
    const request = ++generation
    const paths = file ? [file] : await candidates(ctx, (await ctx.listTabs()).items)
    const next = await discover(ctx, paths)
    if (request !== generation) return
    ctx.signal.throwIfAborted()
    await clear()
    if (request !== generation) return
    if (!next.size) {
      await ui.notify(file ? "No usable coverage in " + file : "No coverage found. Try Show Coverage from File…", "warning")
      return
    }
    const tabs = (await ctx.listTabs()).items
    if (request !== generation) return
    coverage = next
    for (const tab of tabs) {
      if (request !== generation) return
      if (tab.loaded && !tab.dirty) await mark(tab.path, ctx.signal)
    }
    if (request === generation) await ui.setStatus({ text: "Coverage · " + next.size + (next.size === 1 ? " file" : " files"), command: "hide" })
  }

  commands.register("show", { run: ctx => show(ctx) })
  commands.register("report", {
    async run(ctx) {
      const file = (await ctx.prompt({ title: "Coverage report relative to the project", value: "coverage/lcov.info" }))?.trim()
      if (file) await show(ctx, file)
    },
  })
  commands.register("hide", {
    async run() {
      generation++
      await clear()
    },
  })
  documents.onDidActivate(({ path }) => {
    if (coverage.has(path)) return mark(path)
  })
}
