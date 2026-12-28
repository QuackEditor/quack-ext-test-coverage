import type { Annotation } from "quack"

const maxMarks = 10_000
const maxSourceLines = 1024 * 1024 + 1 // a 1 MiB document made of newlines
type Hits = Map<number, number>
export type Coverage = Map<string, Hits>

export function folder(path: string): string {
  return path.slice(0, path.lastIndexOf("/") + 1)
}

// Build output conventionally sits one level below the package root.
export function reportBase(path: string): string {
  const dir = folder(path)
  return /(?:^|\/)(?:coverage|reports?|out|build)\/$/.test(dir) ? folder(dir.slice(0, -1)) : dir
}

// Never open a path taken from a report. Match against named tabs only.
function sourcePath(name: string, base: string, project: string, module: string): string | undefined {
  let path = name.trim().replace(/\\/g, "/").replace(/^file:\/\//, "")
  if (/^(?:[a-z]:)?\//i.test(path)) {
    const marker = "/" + project + "/"
    const at = path.lastIndexOf(marker)
    if (!project || at < 0) return
    path = path.slice(at + marker.length)
    base = ""
  } else if (module && path.startsWith(module + "/")) {
    path = path.slice(module.length + 1)
  } else if (path.replace(/^\.\//, "").startsWith(base)) {
    base = ""
  }
  const parts: string[] = []
  for (const part of (base + path).split("/")) {
    if (part === "." || !part) continue
    if (part === "..") {
      if (!parts.pop()) return
    } else parts.push(part)
  }
  return parts.join("/")
}

interface IstanbulFile {
  path?: string
  statementMap?: Record<string, { start?: { line?: number } }>
  s?: Record<string, number>
}

const pause = () => new Promise<void>(done => setTimeout(done))

// A project can contain multiple formats from the same run. Use the highest
// hit count for a line so duplicated reports don't inflate the numbers.
export async function readReport(coverage: Coverage, report: string, text: string, project: string, module = "", signal?: AbortSignal): Promise<boolean> {
  const base = reportBase(report)
  let records = 0
  function add(path: string | undefined, first: number, last: number, count: number) {
    if (!path || !Number.isSafeInteger(first) || first < 1 || !Number.isSafeInteger(last) ||
        last < first || last > maxSourceLines || !Number.isSafeInteger(count) || count < 0) return
    records += last - first + 1
    if (records > 100_000 || last - first >= maxMarks) throw new RangeError("Coverage report has too many lines")
    let hits = coverage.get(path)
    if (!hits) coverage.set(path, hits = new Map())
    for (let i = first - 1; i < last; i++) hits.set(i, Math.max(hits.get(i) ?? 0, count))
  }
  text = text.trim()
  let work = 0
  let previous = 0
  if (text.startsWith("{")) {
    const files: Record<string, IstanbulFile> = JSON.parse(text)
    for (const key of Object.keys(files)) {
      const file = files[key]
      if (!file?.statementMap || !file.s) continue
      const path = sourcePath(typeof file.path === "string" ? file.path : key, base, project, "")
      for (const id of Object.keys(file.statementMap)) {
        const line = file.statementMap[id]?.start?.line
        const hits = file.s[id]
        if (line !== undefined && hits !== undefined) add(path, line, line, hits)
        if (++work % 1000 === 0) {
          await pause()
          signal?.throwIfAborted()
        }
      }
    }
  } else {
    const go = /^mode: (?:set|count|atomic)\r?\n/.test(text)
    let path: string | undefined
    for (const raw of text.split("\n")) {
      const row = raw.endsWith("\r") ? raw.slice(0, -1) : raw
      if (++work % 1000 === 0 || records - previous >= 1000) {
        previous = records
        await pause()
        signal?.throwIfAborted()
      }
      if (go) {
        const m = /^(.+):(\d+)\.\d+,(\d+)\.(\d+) \d+ (\d+)$/.exec(row)
        if (m) {
          const last = Number(m[3]) - (m[4] === "1" ? 1 : 0)
          add(sourcePath(m[1]!, base, project, module), Number(m[2]), last, Number(m[5]))
        }
      } else if (row.startsWith("SF:")) {
        path = sourcePath(row.slice(3), base, project, "")
      } else if (row === "end_of_record") {
        path = undefined
      } else if (path && row.startsWith("DA:")) {
        const m = /^DA:(\d+),(\d+)(?:,.*)?$/.exec(row)
        if (m) add(path, Number(m[1]), Number(m[1]), Number(m[2]))
      }
    }
  }
  return records > 0
}

export async function lineMarks(hits: Hits, text: string): Promise<Annotation[]> {
  const marks: Annotation[] = []
  const lines = text.split("\n").length
  for (const [line, count] of hits) {
    if (line >= lines) continue
    marks.push({ line, color: count > 0 ? "green" : "red", label: count + (count === 1 ? " hit" : " hits") })
    if (marks.length % 1000 === 0) await pause()
    if (marks.length === maxMarks) break
  }
  return marks
}
