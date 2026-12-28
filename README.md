# Quack extension template

Start a [Quack](https://github.com/QuackEditor/Quack) extension from here. The **Word Count** extension at the top of this repository counts words in the active document. Replace it with your own. `examples/` has more to learn from.

## Start

1. Choose **Use this template** on GitHub and clone your new repository.
2. Set your own `id`, `name`, `description`, `author`, `license` and `categories` in `quack.json`. The `id` looks like `publisher.name`. Keep it once people use your extension.
3. Install TypeScript with [bun](https://bun.sh): `bun install`
4. In Quack, open the command palette, choose **Extensions: Load Folder** and pick the folder.

Try **Count Words** under the name you chose on an open document. [See the result in Quack](assets/word-count-notice.png).

Delete `examples/` and the `types:examples` script when you no longer need them, and put your own name in `LICENSE`.

## Check and test

`quack-ext` comes with Quack.

```sh
quack-ext check .
quack-ext test .
```

`check` builds the extension, compares it with `quack.json` and checks the types. `test` runs `src/*.test.ts` against a fake editor. `bun run types` only checks the types.

`.quack/quack.d.ts` documents the whole API. After an update of Quack, run `quack-ext types .` to refresh it. `AGENTS.md` has the instructions for AI agents.

## Examples

Load the folder of an example to try it. Click its icon to see a screenshot.

| Example | Shows |
|---|---|
| <a href="examples/sort-lines/assets/sort-selection.png"><img src="examples/sort-lines/assets/sort-lines.png" width="28" alt="Preview Sort Lines"></a> [Sort Lines](examples/sort-lines/src/main.ts) | Changing a document as one undo step, giving way when the user types, setting the selection, saving, and suggesting a shortcut |
| <a href="examples/headings/assets/markdown-sidebar.png"><img src="examples/headings/assets/headings.png" width="28" alt="Preview Headings"></a> [Headings](examples/headings/src/main.ts) | A sidebar view that follows the current document and opens a place in it |
| <a href="examples/npm-package/assets/npm-lookup.png"><img src="examples/npm-package/assets/npm-package.png" width="28" alt="Preview npm Package"></a> [npm Package](examples/npm-package/src/main.ts) | A prompt, an HTTP request and a page |
| <a href="examples/typescript-check/assets/typescript-errors.png"><img src="examples/typescript-check/assets/typescript-check.png" width="28" alt="Preview TypeScript Check"></a> [TypeScript Check](examples/typescript-check/src/main.ts) | Saving, running a program that `quack.json` names and listing its errors in the Problems panel |
| <a href="examples/build/assets/build-diagnostics.png"><img src="examples/build/assets/build.png" width="28" alt="Preview Build"></a> [Build](examples/build/src/main.ts) | The same with a command that the user types in, such as `make` or `./gradlew build` |
| <a href="examples/language-server/assets/go-mod-trust.png"><img src="examples/language-server/assets/language-server.png" width="28" alt="Preview Go Module Files"></a> [Language Server](examples/language-server/quack.json) | Problems, hover and more for another language with `quack.json` alone, without code |
| [Issues & Pull Requests](https://github.com/QuackEditor/quack-ext-issues) | In its own repository: accounts, Git and several services behind one interface |

To start from an example, copy its `quack.json`, `assets/` and any `src/` directory to the top. Change `$schema` to `./.quack/manifest.schema.json`.

## Publish

1. Replace the sample icon and screenshots in `assets/` with your own, or remove the optional fields and files. Paths are relative to the folder containing `quack.json`. Use PNG or JPEG files under 4 MiB each and up to six screenshots.
2. Describe the extension and its permissions in your README. Run `quack-ext check .` and `quack-ext test .` before pushing the repository to GitHub.
3. [Submit your repository URL](https://github.com/QuackEditor/extensions/issues/new?template=submit.yml) to [Quack Extensions](https://github.com/QuackEditor/extensions). Once the entry merges and the registry publishes it, users can find it in **Settings → Extensions → Discover**.
4. For each release, raise `version` and tag the matching commit, for example `v1.0.0` for `1.0.0`. The registry checks for new tags daily.

You can always share the Git URL directly. **Extensions: Install from Git** installs the latest commit of the default branch.

The types here can be newer than the Quack that you have. If `check` complains about something in `quack.json`, update Quack or run `quack-ext types .`.
