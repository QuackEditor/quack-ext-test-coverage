import { assert, editor, run, test } from "quack/test"
import { readReport, type Coverage } from "./reports"

const file = "src/math.ts"
const text = "export function abs(x: number) {\n  if (x < 0) return -x\n  return x\n}\n"
const lcov = "TN:\r\nSF:./src/math.ts\r\nDA:2,3,digest\r\nDA:3,0\r\nend_of_record\r\nDA:4,9"
const expected = [{ line: 1, color: "green", label: "3 hits" }, { line: 2, color: "red", label: "0 hits" }] as const

function open(path: string, value: string) {
  editor.setFile(path, value)
  editor.setDocument(path, value)
}

async function visit(path: string) {
  await editor.emit("activate", { path })
  await new Promise<void>(done => setTimeout(done))
}

test("only Show starts coverage, Hide removes it and stops marking new tabs", async () => {
  editor.setFile("coverage/lcov.info", lcov + "\nSF:later.ts\nDA:1,1\nend_of_record")
  open(file, text)
  await visit(file)
  assert.equal(editor.annotations(file), [])
  assert.equal(editor.status, null)
  await run("show")
  assert.equal(editor.annotations(file), expected)
  assert.equal(editor.status, { text: "Coverage · 2 files", command: "hide" })
  open("later.ts", "test()")
  await visit("later.ts")
  assert.equal(editor.annotations("later.ts"), [{ line: 0, color: "green", label: "1 hit" }])
  await run("hide")
  assert.equal(editor.annotations(file), [])
  assert.equal(editor.annotations("later.ts"), [])
  assert.equal(editor.status, null)
  await visit(file)
  assert.equal(editor.annotations(file), [])
})

test("skips drafts and does not restore marks after an edit until Show runs again", async () => {
  editor.setFile("lcov.info", lcov)
  open(file, text)
  editor.setDocument(file, "unsaved\n" + text)
  await run("show")
  await visit(file)
  assert.equal(editor.annotations(file), [])
  open(file, text)
  await run("show")
  assert.equal(editor.annotations(file), expected)
  open(file, text + "changed")
  await visit(file)
  assert.equal(editor.annotations(file), [])
  editor.setFile("lcov.info", "SF:src/math.ts\nDA:1,1\nDA:999999,1")
  await run("show")
  assert.equal(editor.annotations(file), [{ line: 0, color: "green", label: "1 hit" }])
})

test("matches only the package owning a nested report", async () => {
  editor.setFile("packages/a/coverage/lcov.info", lcov)
  open("packages/a/" + file, text)
  open("packages/b/" + file, text)
  await run("show")
  assert.equal(editor.annotations("packages/a/" + file), expected)
  assert.equal(editor.annotations("packages/b/" + file), [])
})

test("Show Coverage from File accepts custom paths, cancellation leaves marks alone", async () => {
  open(file, text)
  editor.setFile("out/custom.txt", lcov)
  editor.answer("out/custom.txt")
  await run("report")
  assert.equal(editor.annotations(file), expected)
  editor.answer(undefined)
  await run("report")
  assert.equal(editor.annotations(file), expected)
  await run("show")
  assert.equal(editor.annotations(file), [])
  assert.equal(editor.notices.at(-1)?.level, "warning")
})

test("Go module paths, block ends and repeated line counts", async () => {
  editor.setFile("go.mod", "module example.com/tools\n\ngo 1.24\n")
  editor.setFile("cover.out", "mode: atomic\nexample.com/tools/a.go:1.2,3.1 2 0\nexample.com/tools/a.go:2.1,2.4 1 4\n")
  open("a.go", "one\ntwo\nthree")
  await run("show")
  assert.equal(editor.annotations("a.go"), [{ line: 0, color: "red", label: "0 hits" }, { line: 1, color: "green", label: "4 hits" }])
})

test("Istanbul counts and LCOV merge by maximum, invalid records never color extra lines", async () => {
  const coverage: Coverage = new Map()
  await readReport(coverage, "coverage/coverage-final.json", JSON.stringify({
    a: { path: "C:\\work\\sample\\src\\math.ts", statementMap: { a: { start: { line: 2 } }, b: { start: { line: 2 } } }, s: { a: 1, b: 5 } },
  }), "sample")
  await readReport(coverage, "lcov.info", "SF:/ci/sample/src/math.ts\nDA:2,3\nDA:0,1\nDA:3,-1\nSF:../other.ts\nDA:1,6", "sample")
  assert.equal([...coverage.keys()], [file])
  assert.equal([...coverage.get(file)!], [[1, 5]])
})

test("a broken JSON report does not hide an LCOV report and missing files are ignored", async () => {
  open(file, text)
  editor.setFile("coverage/coverage-final.json", "{broken")
  editor.setFile("coverage/lcov.info", lcov)
  await run("show")
  assert.equal(editor.annotations(file), expected)
  editor.answer("missing.info")
  await run("report")
  assert.equal(editor.annotations(file), [])
  assert.equal(editor.status, null)
})

test("large reports yield between chunks and keep the last hit", async () => {
  open("many.ts", "step()\n".repeat(2200))
  const rows = Array.from({ length: 2200 }, (_, i) => "DA:" + (i + 1) + "," + i)
  editor.setFile("coverage/lcov.info", "SF:many.ts\n" + rows.join("\n") + "\nend_of_record")
  await run("show")
  const marks = editor.annotations("many.ts")
  assert.equal(marks.length, 2200)
  assert.equal(marks.at(-1), { line: 2199, color: "green", label: "2199 hits" })
})
