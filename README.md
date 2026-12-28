![Test Coverage icon](assets/test-coverage.png)

# Test Coverage

See which lines ran in your last test run. Green lines ran at least once. Red lines had zero hits. Lines missing from the report keep their usual appearance.

![Quack showing green and red lines with execution counts in shipping.ts](assets/shipping-coverage-03.png)

## Use it

In [Quack](https://github.com/QuackEditor/Quack) 0.53.0 or later, open **Settings → Extensions**, search for **Test Coverage** and choose **Install**. Open a local project and use the command palette (`Ctrl+Shift+P`). On first use, allow read access to open documents and project files.

1. Generate a coverage report with your usual test runner.
2. Run **Test Coverage: Show Coverage**. The extension finds local reports and marks matching saved tabs, including files you open afterwards.
3. Run **Show Coverage** again after a test run. Click the coverage entry in the status bar or run **Hide Coverage** to clear the marks.

For a custom filename, use **Show Coverage from File…** and enter its project-relative path. This loads only that report.

The extension starts on command. It never runs tests, watches files, writes to the project or sends data over the network. Editing or closing a marked file clears its annotations. Run **Show Coverage** again to restore them. Unsaved drafts are skipped. A report can be out of date even if the source is saved.

## Reports

| Format | Common paths | How lines are counted |
| --- | --- | --- |
| LCOV | `coverage/lcov.info`, `lcov.info`, `coverage.info`, `*.lcov` | Each `DA` entry supplies the line and hit count. |
| Go cover profile | `coverage.out`, `cover.out` | Each line touched by a block gets its execution count. In `set` mode, 1 means the line ran at least once. |
| Istanbul JSON | `coverage/coverage-final.json`, `coverage-final.json` | Use each statement's starting line and count. |

For a Go project, try `go test -coverprofile=coverage.out ./...`. With Bun, try `bun test --coverage --coverage-reporter=lcov`.

When several blocks, statements or reports describe one line, the highest count wins. To inspect one run alone, choose its report explicitly.

Discovery uses Quack's file search and also checks common output paths, including ignored ones, at the project root and above open files. For an ignored nested report, open a source file in its package before running the command or specify the report path directly.

Source paths can be relative to the project or package. Absolute paths must include the project folder name. Go module paths are resolved through `go.mod`. Quack limits each report and source document to 1 MiB and each tab to 10,000 marks. Discovery checks up to 96 paths and processes up to 4 million characters of reports per command.

## Development

Use the `quack-ext` binary from a build of Quack with API 5.

```sh
bun install --frozen-lockfile
quack-ext types .
quack-ext check . --json
quack-ext test . --json
```
