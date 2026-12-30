const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vscode = require('vscode')
const manifest = require('./package.json')

const run = (name, ...args) => vscode.commands.executeCommand(`vscode.execute${name}Provider`, ...args)
const diagnostics = doc => vscode.languages.getDiagnostics(doc.uri)
const codeOf = warning => warning.code?.value ?? warning.code
const targetUri = loc => loc.targetUri ?? loc.uri
const targetRange = loc => loc.targetSelectionRange ?? loc.range

async function waitFor(check, message) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (await check()) return
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.fail(message)
}

const specificationCommand = 'heme-us-patent.openSpecification'
const sample = {
  ext: 'uspat', id: 'heme-patent-us', name: 'Claim 1', preview: 'sloped plate',
  command: 'heme-us-patent.openExample', title: 'Open Example',
  first: 'of claim 1', missing: '9', range: '1–3', repair: '2', second: 'Claim 2', last: '5'
}

async function fixes(doc, selection, kind = 'quickfix') {
  const actions = await run('CodeAction', doc.uri, selection, kind)
  return (actions ?? []).filter(action => action.title.startsWith('Change reference to Claim '))
}

// VS Code cancels pending actions when its provider registry changes during
// startup. A late cancellation can turn three returned actions into [].
// Several registrations may overlap startup. Wait at most 600 ms in total
// between attempts, only for expected actions on the unchanged draft.
// https://github.com/microsoft/vscode/blob/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d/src/vs/editor/contrib/codeAction/browser/codeAction.ts#L143-L148
async function offeredFixes(doc, selection) {
  const { version, languageId } = doc
  assert.equal(languageId, sample.id)
  const checkSnapshot = () => assert.ok(!doc.isClosed && doc.version === version && doc.languageId === languageId,
    'The draft must stay open and unchanged during a Quick Fix lookup')
  for (const delay of [0, 40, 80, 160, 320]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    checkSnapshot()
    let actions
    try {
      actions = await fixes(doc, selection)
    } catch (error) {
      if (error?.name !== 'Canceled' && error?.name !== 'Cancelled') throw error
    }
    checkSnapshot()
    if (actions?.length) return actions
  }
  return []
}

async function exerciseQuickFix(doc, warning, outline) {
  const before = doc.getText()
  const dirty = doc.isDirty
  const { range } = warning
  const numbers = ['1', '2', '3']
  // executeCodeActionProvider omits linked diagnostics. The Blood client
  // separately verifies the complete diagnostic and document version.
  assert.deepEqual(await fixes(doc, range, 'refactor'), [])
  assert.deepEqual(await fixes(doc, outline[4].range), [])
  let selected
  for (const selection of [range, new vscode.Range(range.start, range.start), new vscode.Range(range.end, range.end)]) {
    const actions = await offeredFixes(doc, selection)
    assert.equal(actions.length, 3,
      `Expected 3 choices for ${sample.id} at ${selection.start.character}–${selection.end.character}`)
    for (const [i, action] of actions.entries()) {
      assert.equal(action.kind?.value, 'quickfix')
      assert.ok(!action.isPreferred && !action.disabled && !action.command)
      assert.equal(action.edit.size, 1)
      const edits = action.edit.get(doc.uri)
      assert.equal(edits.length, 1)
      assert.ok(edits[0].range.isEqual(range))
      assert.equal(edits[0].newText, numbers[i])
      if (edits[0].newText === sample.repair) {
        assert.ok(action.title.includes(sample.second))
        assert.ok(action.title.includes('The dew collector'))
        selected = action
      }
    }
    assert.equal(doc.getText(), before)
  }
  assert.ok(selected)
  const fixed = before.slice(0, doc.offsetAt(range.start)) + sample.repair + before.slice(doc.offsetAt(range.end))
  assert.ok(await vscode.workspace.applyEdit(selected.edit))
  assert.equal(doc.getText(), fixed)
  await waitFor(() => diagnostics(doc).length === 0, 'The selected fix should clear the warning')
  assert.deepEqual(await fixes(doc, range), [])
  const target = outline[1].selectionRange
  const definitions = await run('Definition', doc.uri, range.start)
  assert.equal(definitions.length, 1)
  assert.ok(targetRange(definitions[0]).isEqual(target) && targetUri(definitions[0]).toString() === doc.uri.toString())
  assert.ok(definitions[0].targetRange?.isEqual(outline[1].range))
  assert.ok(definitions[0].originSelectionRange?.isEqual(range))
  const uses = await run('Reference', doc.uri, target.start)
  assert.ok(uses.some(loc => loc.range.isEqual(range) && loc.uri.toString() === doc.uri.toString()))
  assert.ok(uses.some(loc => doc.getText(loc.range) === sample.range))
  await vscode.commands.executeCommand('undo')
  assert.equal(doc.getText(), before)
  assert.equal(doc.isDirty, dirty)
  await waitFor(() => diagnostics(doc).length === 1 && diagnostics(doc)[0].range.isEqual(range) &&
    diagnostics(doc)[0].message === warning.message, 'One Undo should restore the exact warning')
  assert.equal(codeOf(diagnostics(doc)[0]), 'missing-claim')
}

async function exerciseStructure(doc) {
  const { uri } = doc
  const command = (name, ...args) => vscode.commands.executeCommand(`vscode.${name}`, ...args)
  const outline = await run('DocumentSymbol', uri)
  const lines = outline.map(symbol => symbol.range)
  const folds = await run('FoldingRange', uri)
  const folded = (start, end) => folds.some(fold => fold.start === start && fold.end === end)
  for (const { start, end } of lines.slice(0, 4)) assert.ok(folded(start.line, end.line), `Claim on line ${start.line}`)
  assert.ok(folded(doc.positionAt(doc.getText().indexOf('What is claimed')).line, lines[4].end.line))

  const second = outline[1].selectionRange
  const marks = await command('executeDocumentHighlights', uri, second.start)
  assert.deepEqual(marks.map(mark => [doc.getText(mark.range), mark.kind]), [
    ['2', vscode.DocumentHighlightKind.Write], [sample.range, vscode.DocumentHighlightKind.Read]
  ])

  const interval = passage(doc, sample.range)
  const [selection] = await run('SelectionRange', uri, [interval.end])
  const steps = []
  for (let step = selection; step; step = step.parent) steps.push(doc.getText(step.range))
  assert.ok(steps.includes(sample.range) && steps.includes(`claims ${sample.range}`))
  assert.ok(steps.includes(doc.getText(lines[3])) && steps.at(-1) === doc.getText())

  const [item] = await command('prepareCallHierarchy', uri, second.start)
  assert.equal(item.name, sample.second)
  assert.ok(item.selectionRange.isEqual(second))
  const incoming = await command('provideIncomingCalls', item)
  assert.deepEqual(incoming.map(call => call.from.name), ['Claim 4'])
  assert.ok(incoming[0].fromRanges[0].isEqual(interval))
  const [kit] = await command('prepareCallHierarchy', uri, outline[3].selectionRange.start)
  const outgoing = await command('provideOutgoingCalls', kit)
  assert.deepEqual(outgoing.map(call => call.to.name), ['Claim 1', 'Claim 2', 'Claim 3'])
  assert.ok(outgoing.every(call => call.to.uri.toString() === uri.toString()))
}

async function exercise(doc) {
  const editor = await vscode.window.showTextDocument(doc, { preview: false })
  const uri = doc.uri
  const edit = async (range, text) => assert.ok(await editor.edit(builder => builder.replace(range, text)))
  const warning = diagnostics(doc)[0]
  assert.equal(warning.source, 'heme-us-patent')
  assert.equal(warning.severity, vscode.DiagnosticSeverity.Warning)
  assert.equal(codeOf(warning), 'missing-claim')
  assert.ok(warning.message.includes('Claim 5 refers to Claim 9'))
  assert.equal(doc.getText(warning.range), sample.missing)
  assert.ok(doc.lineAt(warning.range.start.line).text.slice(0, warning.range.start.character).includes('💧'))
  const missing = await run('Hover', uri, warning.range.start)
  assert.equal(missing?.length ?? 0, 0, 'The missing link warning should appear just once')

  const outline = await run('DocumentSymbol', uri)
  assert.equal(outline.length, 5)
  assert.equal(outline[0].name, sample.name)
  assert.ok(outline[0].detail.includes(sample.preview))
  assert.ok(outline[0].range.end.line > outline[0].range.start.line)
  assert.equal(doc.getText(outline[4].selectionRange), sample.last)
  await exerciseStructure(doc)
  await exerciseQuickFix(doc, warning, outline)
  const start = doc.getText().indexOf(sample.first)
  assert.ok(start >= 0)
  const numberAt = sample.first.search(/[1１]/)
  const point = doc.positionAt(start + numberAt)
  // At an adjacent-word boundary VS Code can return the word to the left.
  const word = doc.getWordRangeAtPosition(point.translate(0, 1))
  assert.equal(word && doc.getText(word), sample.first[numberAt], sample.id)
  for (const caret of [point, point.translate(0, 1)]) {
    const hovers = await run('Hover', uri, caret)
    assert.ok(hovers.some(h => h.contents.some(item => item.value.replaceAll('&nbsp;', ' ').includes(sample.preview))))
    const definitions = await run('Definition', uri, caret)
    assert.equal(definitions.length, 1)
    assert.equal(targetUri(definitions[0]).toString(), uri.toString())
    assert.ok(targetRange(definitions[0]).isEqual(outline[0].selectionRange))
    assert.ok(definitions[0].targetRange?.isEqual(outline[0].range))
  }
  const heading = outline[1].selectionRange
  for (const caret of [heading.start, heading.end]) {
    const references = await run('Reference', uri, caret)
    assert.ok(references.some(loc => doc.getText(loc.range) === sample.range))
    assert.ok(references.every(loc => loc.uri.toString() === uri.toString()))
  }

  await edit(warning.range, '')
  await waitFor(() => !diagnostics(doc).length, 'A blank number should clear the missing link')
  const suggestions = await run('CompletionItem', uri, warning.range.start)
  const item = suggestions.items.find(i => i.label === sample.second)
  assert.ok(item, `Expected a completion for ${sample.second}`)
  const replace = item.range?.replacing ?? item.range
  assert.ok(replace.start.isEqual(warning.range.start) && replace.isEmpty)
  assert.equal(item.insertText, sample.repair)
  await edit(replace, item.insertText)
  assert.ok(targetRange((await run('Definition', uri, warning.range.start))[0]).isEqual(outline[1].selectionRange))

  await edit(outline[4].selectionRange, sample.repair)
  await waitFor(() => diagnostics(doc).some(d => codeOf(d) === 'duplicate-claim'), 'Expected a duplicate heading warning')
  const duplicate = diagnostics(doc).find(d => codeOf(d) === 'duplicate-claim')
  assert.deepEqual(await fixes(doc, duplicate.range), [])
  assert.equal(duplicate.relatedInformation?.length, 1)
  const original = duplicate.relatedInformation[0]
  assert.equal(original.location.uri.toString(), uri.toString())
  assert.ok(original.location.range.isEqual(outline[1].selectionRange))
  assert.equal(original.message, 'First heading')
  assert.equal((await run('Definition', uri, warning.range.start)).length, 2)
  await edit(outline[4].selectionRange, sample.last)
  await waitFor(() => diagnostics(doc).length === 0, 'Expected a repaired draft to be quiet')
  await exerciseWrappedLinks(doc, edit)
  await exerciseCompletionBeforeProse(doc, edit)
  await exerciseRangeRepair(doc, edit)
  await exerciseDigitWidths(doc, edit)
  await exerciseNumberedSteps(doc, edit)
  await vscode.commands.executeCommand('workbench.action.files.revert')
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === sample.missing,
    'Reverting the draft should restore its original warning')
}

async function exerciseCompletionBeforeProse(doc, edit) {
  const lead = '1. A lamp.\n2. The lamp of claim '
  const tail = 'wherein a plate is flat.'
  await edit(new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), lead + tail)
  const point = doc.positionAt(lead.length)
  const list = await run('CompletionItem', doc.uri, point)
  const item = list.items.find(candidate => candidate.label === sample.name)
  assert.equal(item?.insertText, '1 ')
  const range = item.range?.replacing ?? item.range
  assert.ok(range.isEmpty && range.start.isEqual(point))
  await edit(range, item.insertText)
  assert.equal(doc.getText(), lead + '1 ' + tail)
  const definitions = await run('Definition', doc.uri, point)
  assert.equal(definitions.length, 1)
  assert.equal(targetRange(definitions[0]).start.line, 0)
}

async function exerciseNumberedSteps(doc, edit) {
  const selection = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  await edit(selection, [
    'What I claim is:',
    '1. A method comprising the steps of',
    '    1. receiving a signal',
    'from an antenna;',
    '    2. filtering the signal.',
    '2. The method of claim 1 and 20–30 mm spacing. The device of claim',
    'Claim 3.',
    '   A base.',
    '4. The assembly of claim 1, 2, or 3.',
    'Claim 5 (canceled):',
    'Claim 6'
  ].join('\n'))
  await waitFor(() => diagnostics(doc).length === 0, 'An incomplete heading and method steps should be quiet')
  const symbols = await run('DocumentSymbol', doc.uri)
  assert.deepEqual(symbols.map(s => s.name), ['Claim 1', 'Claim 2', 'Claim 3', 'Claim 4'])
  assert.equal(symbols[0].range.end.line, 4)
  assert.equal(symbols[2].detail, 'A base.')
  const targets = await run('Definition', doc.uri, new vscode.Position(2, 4))
  assert.equal(targets?.length ?? 0, 0)
  const middle = new vscode.Position(8, doc.lineAt(8).text.indexOf('2,'))
  const items = await run('CompletionItem', doc.uri, middle)
  const item = items.items.find(i => i.label === 'Claim 2')
  assert.ok(item)
  assert.equal(doc.getText(item.range?.replacing ?? item.range), '2')
  const defs = await run('Definition', doc.uri, middle)
  assert.ok(targetRange(defs[0]).isEqual(symbols[1].selectionRange))
}

async function exerciseRangeRepair(doc, edit) {
  const source = [
    'Background', '1. An illustration of claim 88.', 'What is claimed:',
    'Claim 1 (withdrawn – currently amended): A lamp.', '2. A mount.', '3. A lens.',
    '5. - 6. (canceled)', '10. A lamp of claims 1 to 9 additionally comprising a lens.'
  ]
  await edit(new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), source.join('\n'))
  const prefix = '1 to '
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === prefix + sample.missing,
    'Expected the full interval for the first missing interior number')
  const interval = diagnostics(doc)[0].range
  assert.deepEqual(await fixes(doc, interval), [])
  const endpoint = interval.end.translate(0, -1)
  const outline = await run('DocumentSymbol', doc.uri)
  assert.equal(outline.length, 4)
  assert.equal(outline[0].name, sample.name)
  assert.equal(outline[0].detail, 'A lamp.')
  const suggestions = await run('CompletionItem', doc.uri, endpoint)
  const repair = '3'
  const item = suggestions.items.find(i => i.insertText === repair)
  assert.ok(item)
  const replace = item.range?.replacing ?? item.range
  assert.equal(doc.getText(replace), sample.missing)
  await edit(replace, item.insertText)
  await waitFor(() => diagnostics(doc).length === 0, 'Expected the corrected interval to be quiet')
  assert.equal(doc.getText(interval), prefix + repair)
  const previews = await run('Hover', doc.uri, interval.end)
  const lens = 'A lens.'
  assert.ok(previews.some(h => h.contents.some(item => item.value.replaceAll('&nbsp;', ' ').includes(lens))))
  const defs = await run('Definition', doc.uri, interval.end)
  assert.equal(defs.length, 1)
  assert.ok(targetRange(defs[0]).isEqual(outline[2].selectionRange))
  const middle = await run('Reference', doc.uri, outline[1].selectionRange.start)
  assert.ok(middle.some(loc => loc.range.isEqual(interval)))
  const last = await run('Reference', doc.uri, outline[2].selectionRange.start)
  assert.ok(last.some(loc => loc.range.isEqual(replace)))
}

async function exerciseDigitWidths(doc, edit) {
  const selection = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  await edit(selection, '１２３. A filter.\n124. A “測定 💧” label for the filter of claim 1２.')
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === '1２',
    'Expected the complete mixed-width citation')
  const range = diagnostics(doc)[0].range
  assert.deepEqual(await fixes(doc, range), [])
  const list = await run('CompletionItem', doc.uri, range.end)
  const item = list.items.find(i => i.label === 'Claim 123')
  assert.equal(item?.insertText, '1２３')
  assert.ok((item.range?.replacing ?? item.range).isEqual(range))
  await edit(range, '９')
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === '９',
    'Expected a single full-width citation')
  const [choice] = await offeredFixes(doc, diagnostics(doc)[0].range)
  assert.ok(choice && !choice.isPreferred)
  assert.equal(choice.edit.get(doc.uri)[0].newText, '１２３')
  assert.ok(await vscode.workspace.applyEdit(choice.edit))
  await waitFor(() => !diagnostics(doc).length, 'Full-width replacement should resolve')
  assert.ok(doc.getText().endsWith('claim １２３.'))
}

async function exerciseWrappedLinks(doc, edit) {
  const text = [
    'Listing of Claims:', 'Claim 1 (original): A lamp.', '2. A kit of claim 1, and 12 screws.',
    '3. A lamp according to claim', '   1.', '4. The lamp of claims 1 or', '   2.',
    'Claims 5–7 (canceled)', '8. A #8 screw according to claim 99.',
    'ABSTRACT OF THE DISCLOSURE', '1. Compare claim 13.'
  ]
  const selection = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  await edit(selection, text.join('\n'))
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === sample.missing.repeat(2),
    'Expected only the two-digit broken citation')
  assert.equal(codeOf(diagnostics(doc)[0]), 'missing-claim')
  const symbols = await run('DocumentSymbol', doc.uri)
  assert.equal(symbols.length, 5)
  const wrapped = new vscode.Position(6, 4)
  const definitions = await run('Definition', doc.uri, wrapped)
  assert.equal(definitions.length, 1)
  assert.ok(targetRange(definitions[0]).isEqual(symbols[1].selectionRange))
  const choices = await run('CompletionItem', doc.uri, wrapped)
  assert.ok(choices.items.some(i => i.label === sample.second && i.insertText === sample.repair))
}

function serverPids(extension) {
  const app = fs.realpathSync(extension.extensionPath)
  assert.equal(app, fs.realpathSync(process.env.US_PATENT_TEST_EXTENSION))
  const binary = path.join(app, 'bin', 'heme-us-patent-lsp')
  // Inspect only this Linux test host's own children. No workspace command,
  // PATH lookup or mock client can pass in place of the bundled executable.
  const children = fs.readFileSync(`/proc/${process.pid}/task/${process.pid}/children`, 'utf8').trim().split(/\s+/)
  return children.filter(pid => {
    try {
      return fs.readlinkSync(`/proc/${pid}/exe`) === binary &&
        fs.readlinkSync(`/proc/${pid}/cwd`) === path.dirname(binary)
    } catch { return false }
  }).map(Number)
}

function checkServer(extension) {
  const pids = serverPids(extension)
  assert.equal(pids.length, 1, 'Expected one child with the extension-local executable and working directory')
  return pids[0]
}

async function restartServer(extension, doc) {
  // Only the disposable profile's verified direct child can be stopped here.
  const original = checkServer(extension)
  const range = diagnostics(doc)[0].range
  process.kill(original, 'SIGTERM')
  await waitFor(() => {
    const pids = serverPids(extension)
    return pids.length === 1 && pids[0] !== original
  }, 'The language client should replace its stopped child exactly once')
  // A new PID alone cannot confirm initialization, provider registration
  // or synchronization of drafts that were open before the restart.
  await waitFor(async () => (await run('DocumentSymbol', doc.uri))?.length === 5,
    'The replacement server should index the original open draft')
  assert.equal((await offeredFixes(doc, range)).length, 3,
    'The replacement server should offer all three Quick Fixes on the original open draft')
}

function checkDefaults(doc) {
  const editor = vscode.workspace.getConfiguration('editor', doc)
  const wrap = doc.languageId === 'plaintext' ? 'off' : 'on'
  assert.equal(editor.get('wordWrap'), wrap, doc.languageId)
  if (wrap === 'on') assert.equal(editor.inspect('wordWrap').defaultLanguageValue, 'on')
  assert.equal(editor.get('unicodeHighlight.nonBasicASCII'), 'inUntrustedWorkspace')
  // VS Code has its own relaxed defaults for plain text.
  if (doc.languageId !== 'plaintext') {
    assert.equal(editor.get('unicodeHighlight.invisibleCharacters'), true)
    assert.equal(editor.get('unicodeHighlight.ambiguousCharacters'), true)
  }
  const allowed = editor.get('unicodeHighlight.allowedCharacters')
  for (const char of '–—‘’“”µ') {
    assert.equal(allowed[char], doc.languageId === sample.id ? true : undefined,
      `Unexpected punctuation setting for ${doc.languageId} and ${char}`)
  }
  assert.equal(allowed['\u3000'], undefined)
  for (const char of ['\u202e', '\u2066', '\u200b', '\u200d', '\u00ad', 'а']) assert.notEqual(allowed[char], true)
}

function checkCommands(extension) {
  const { activationEvents, contributes } = extension.packageJSON
  assert.deepEqual(contributes.languages.map(l => l.id), [sample.id])
  assert.deepEqual(contributes.languages[0].extensions, ['.uspat'])
  assert.deepEqual(contributes.commands.map(c => c.command), [sample.command, specificationCommand])
  const events = [`onLanguage:${sample.id}`, `onCommand:${sample.command}`, `onCommand:${specificationCommand}`]
  assert.deepEqual([...activationEvents].sort(), events.sort())
  const japanese = JSON.parse(fs.readFileSync(path.join(extension.extensionPath, 'package.nls.ja.json'), 'utf8'))
  const english = JSON.parse(fs.readFileSync(path.join(extension.extensionPath, 'package.nls.json'), 'utf8'))
  const messages = /^ja(?:-|$)/i.test(vscode.env.language) ? japanese : english
  assert.deepEqual(Object.keys(english).sort(), Object.keys(japanese).sort())
  assert.equal(extension.packageJSON.description, messages['extension.description'])
  for (const key of ['extension.description', 'status.starting', 'status.active', 'status.stopped',
    'status.excluded', 'status.detail', 'status.unavailable', 'status.conflict']) {
    assert.ok(english[key]?.length && japanese[key]?.length && english[key] !== japanese[key], key)
  }
  const item = contributes.commands.find(item => item.command === sample.command)
  assert.equal(item.category, 'Heme US Patent')
  const title = manifest.contributes.commands.find(c => c.command === sample.command).title
  assert.equal(english[title.slice(1, -1)], sample.title)
  assert.equal(item.title.value ?? item.title, messages[title.slice(1, -1)])
  assert.match(japanese[title.slice(1, -1)], /開く/)
  const spec = contributes.commands.find(entry => entry.command === specificationCommand)
  assert.equal(spec.category, 'Heme US Patent')
  assert.equal(spec.title.value ?? spec.title, messages['command.openSpecification'])
  assert.equal(english['command.openSpecification'], 'Open Specification Example')
  assert.match(japanese['command.openSpecification'], /明細書/)
}

async function switchModes(doc) {
  const original = doc.getText()
  doc = await vscode.languages.setTextDocumentLanguage(doc, sample.id)
  const editor = await vscode.window.showTextDocument(doc, { preview: false })
  assert.equal(doc.languageId, sample.id)
  await waitFor(() => diagnostics(doc).length === 1 && doc.getText(diagnostics(doc)[0].range) === sample.missing,
    'Switching languages should replace the original diagnostics')
  const symbols = await run('DocumentSymbol', doc.uri)
  assert.deepEqual(symbols?.map(s => s.name), [sample.name, sample.second], `Missing Outline after switching ${doc.uri}`)
  checkDefaults(doc)
  // An ordinary edit and undo must each update the Outline exactly once.
  const end = doc.lineAt(symbols[0].selectionRange.start.line).range.end
  const suffix = ' Added text.'
  assert.ok(await editor.edit(builder => builder.insert(end, suffix)))
  const changed = await run('DocumentSymbol', doc.uri)
  assert.equal(changed.length, 2)
  assert.equal(changed[0].detail, symbols[0].detail + suffix)
  await vscode.commands.executeCommand('undo')
  assert.equal(doc.getText(), original)
  const restored = await run('DocumentSymbol', doc.uri)
  assert.equal(restored.length, 2)
  assert.equal(restored[0].detail, symbols[0].detail)
  doc = await vscode.languages.setTextDocumentLanguage(doc, 'plaintext')
  await waitFor(() => diagnostics(doc).length === 0, 'Switching to plain text should clear diagnostics')
  assert.equal((await run('DocumentSymbol', doc.uri))?.length ?? 0, 0)
  assert.equal(doc.getText(), original)
  checkDefaults(doc)
}

async function checkScheme() {
  const scheme = 'heme-us-patent-test'
  const provider = vscode.workspace.registerTextDocumentContentProvider(scheme, {
    provideTextDocumentContent: () => '1. A lamp.\n2. A lamp of claim 9.'
  })
  try {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.parse(`${scheme}:/lamp.uspat`))
    assert.equal(doc.languageId, 'heme-patent-us')
    await vscode.window.showTextDocument(doc)
    assert.equal((await run('DocumentSymbol', doc.uri))?.length ?? 0, 0)
    assert.equal(diagnostics(doc).length, 0)
  } finally {
    provider.dispose()
  }
}

async function openExamples(extension, folder) {
  const uris = new Set()
  for (let copy = 0; copy < 2; copy++) {
    const original = fs.readFileSync(path.join(folder, `dew.${sample.ext}`), 'utf8')
    await vscode.commands.executeCommand(sample.command)
    const editor = vscode.window.activeTextEditor
    const doc = editor.document
    assert.ok(extension.isActive && doc.isUntitled && doc.isDirty)
    assert.equal(doc.languageId, sample.id)
    assert.equal(doc.getText(), original)
    assert.equal(uris.has(doc.uri.toString()), false, 'Every command opens a fresh copy')
    uris.add(doc.uri.toString())
    checkDefaults(doc)
    await waitFor(() => diagnostics(doc).length === 1, 'Expected an unsaved sample warning')
    const outline = await run('DocumentSymbol', doc.uri)
    assert.equal(outline.length, 5)
    const warning = diagnostics(doc)[0]
    assert.equal(doc.getText(warning.range), sample.missing)
    await exerciseQuickFix(doc, warning, outline)
  }
}

function passage(doc, value) {
  const index = doc.getText().indexOf(value)
  assert.ok(index >= 0, value)
  return new vscode.Range(doc.positionAt(index), doc.positionAt(index + value.length))
}

async function hoverText(doc, range) {
  const hovers = await run('Hover', doc.uri, range.start)
  const values = hovers.flatMap(entry => entry.contents.map(item => item.value))
  return values.join('\n').replaceAll('&nbsp;', ' ').replaceAll('\\', '')
}

async function exerciseWording(editor, original, phrase, typed) {
  const doc = editor.document
  const target = passage(doc, phrase)
  assert.ok(await editor.edit(b => b.replace(target, typed)))
  const caret = target.start.translate(0, typed.length)
  const result = await run('CompletionItem', doc.uri, caret)
  const item = result.items.find(i => i.detail === 'Specification wording' && i.label.startsWith(phrase))
  assert.ok(item, 'Expected a completion of ' + typed)
  assert.equal(item.insertText, phrase)
  const range = item.range?.replacing ?? item.range
  assert.equal(doc.getText(range), typed)
  assert.ok(range.end.isEqual(caret))
  assert.ok(await editor.edit(b => b.replace(range, item.insertText)))
  assert.equal(doc.getText(), original, 'Preserve surrounding numbers and punctuation')
  await vscode.commands.executeCommand('undo')
  assert.equal(doc.getText(new vscode.Range(target.start, caret)), typed)
  await vscode.commands.executeCommand('undo')
  assert.equal(doc.getText(), original)
}

async function exerciseSpecification(extension, folder, fromCommand) {
  const file = path.join(folder, 'collector.uspat')
  const original = fs.readFileSync(file, 'utf8')
  if (fromCommand) {
    // Command arguments never choose a file in the workspace.
    await vscode.commands.executeCommand(specificationCommand, '../other.jppat')
  } else {
    const saved = await vscode.workspace.openTextDocument(file)
    await vscode.window.showTextDocument(saved, { preview: false })
  }
  const editor = vscode.window.activeTextEditor
  const doc = editor.document
  const uri = doc.uri
  assert.ok(extension.isActive)
  assert.equal(doc.languageId, sample.id)
  assert.equal(doc.isUntitled, fromCommand)
  assert.equal(doc.isDirty, fromCommand)
  assert.equal(doc.getText(), original)
  checkDefaults(doc)
  const focus = passage(doc, 'even more preferably')
  if (fromCommand) assert.ok(editor.selection.active.isEqual(focus.start))
  await waitFor(async () => (await run('DocumentSymbol', uri))?.length === 9,
    'Expected specification sections and all three claims')
  const symbols = await run('DocumentSymbol', uri)
  assert.deepEqual(symbols.map(symbol => symbol.name), [
    'Detailed Description', 'Embodiment A', 'Alternative Embodiment B',
    'Example 1', 'Alternative Example 2', 'Comparative Example 1', 'Claim 1', 'Claim 2', 'Claim 3'
  ])
  assert.equal(diagnostics(doc).length, 0)
  const overview = await hoverText(doc, focus)
  for (const text of ['even more preferably', '18000 nm', '18 µm', 'inside range', 'Example 1',
    'Alternative Example 2', 'Comparative Example 1', 'Claim 2']) {
    assert.ok(overview.includes(text), text + ' missing from ' + overview)
  }
  const base = passage(doc, 'at least 10 µm and less than 30 µm')
  assert.match(await hoverText(doc, base), /at excluded upper bound/)
  const mm = passage(doc, '0.028 mm')
  const example = passage(doc, '18000 nm')
  const whole = new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length))
  const labelText = hint => typeof hint.label === 'string' ? hint.label : hint.label.map(part => part.value).join('')
  const hints = await run('InlayHint', uri, whole)
  assert.equal(hints.length, 2)
  assert.equal(labelText(hints[0]), '= 28 µm')
  assert.ok(hints[0].position.isEqual(mm.end) && hints[0].paddingLeft)
  assert.ok(Array.isArray(hints[0].label) && hints[0].label[0].location?.range.isEqual(base))
  assert.equal(labelText(hints[1]), '= 18 µm')
  assert.ok(hints[1].position.isEqual(example.end) && hints[1].paddingLeft)
  assert.ok(Array.isArray(hints[1].label) && hints[1].label[0].location?.range.isEqual(base))
  const onlyNm = await run('InlayHint', uri, example)
  assert.equal(onlyNm.length, 1)
  assert.equal(labelText(onlyNm[0]), '= 18 µm')
  assert.equal((await run('InlayHint', uri, base)).length, 0)
  const measureMarks = await vscode.commands.executeCommand('vscode.executeDocumentHighlights', uri, example.start)
  assert.equal(measureMarks.filter(mark => mark.kind === vscode.DocumentHighlightKind.Write).length, 1)
  assert.equal(measureMarks.filter(mark => mark.kind === vscode.DocumentHighlightKind.Read).length, 9)
  const definitions = await run('Definition', uri, example.start)
  assert.equal(definitions.length, 1)
  assert.ok(targetRange(definitions[0]).isEqual(base))
  assert.ok(definitions[0].originSelectionRange?.isEqual(example))
  assert.ok(definitions[0].targetRange?.contains(base))
  const enclosing = passage(doc, '15 to 22 µm inclusive')
  assert.ok(targetRange((await run('Definition', uri, focus.start))[0]).isEqual(enclosing))
  const refs = await run('Reference', uri, focus.start)
  assert.equal(refs.length, 10)
  assert.ok(refs.some(item => item.range.isEqual(example)))
  assert.ok(refs.every(item => item.uri.toString() === uri.toString()))
  const digits = passage(doc, '22 µm').start
  assert.ok(await editor.edit(b => b.replace(new vscode.Range(digits, digits.translate(0, 2)), '19')))
  await waitFor(() => diagnostics(doc).some(d => codeOf(d) === 'preference-range'), 'No containment warning')
  assert.equal(diagnostics(doc).length, 1)
  const [warning] = diagnostics(doc)
  assert.equal(doc.getText(warning.range), '17 to 20 µm inclusive')
  assert.ok(warning.message.includes('upper') && warning.message.includes('15 to 19'))
  assert.equal(warning.relatedInformation.length, 1)
  assert.equal(doc.getText(warning.relatedInformation[0].location.range), '15 to 19 µm inclusive')
  assert.deepEqual(await fixes(doc, warning.range), [])
  await vscode.commands.executeCommand('undo')
  assert.equal(doc.getText(), original)
  await waitFor(() => !diagnostics(doc).length, 'Range warning remained after undo')

  const cue = passage(doc, 'For example')
  const list = await hoverText(doc, cue)
  for (const fragment of ['plate material', 'copper', 'Embodiment A', 'Alternative Embodiment B',
    'Alternative Example 2', 'brass', 'comparative only', 'titanium', 'listed only']) {
    assert.ok(list.includes(fragment), fragment + ' missing from ' + list)
  }
  const copper = passage(doc, 'copper')
  const copperMarks = await vscode.commands.executeCommand('vscode.executeDocumentHighlights', uri, copper.start)
  assert.equal(copperMarks.filter(mark => mark.kind === vscode.DocumentHighlightKind.Write).length, 1)
  assert.equal(copperMarks.filter(mark => mark.kind === vscode.DocumentHighlightKind.Read).length, 2)
  const matches = await run('Definition', uri, copper.start)
  assert.equal(matches.length, 2)
  for (const match of matches) {
    assert.equal(doc.getText(targetRange(match)), 'copper')
    assert.ok(targetRange(match).start.isAfter(copper.start))
    assert.ok(match.originSelectionRange?.isEqual(copper))
    const [source] = await run('Definition', uri, targetRange(match).start)
    assert.ok(targetRange(source).isEqual(copper))
  }
  assert.equal((await run('Reference', uri, cue.start)).length, 10)
  const titanium = passage(doc, 'titanium')
  assert.equal((await run('Definition', uri, titanium.start)).length, 0)
  assert.ok(await editor.edit(b => b.replace(targetRange(matches[0]), 'titanium')))
  assert.equal((await run('Definition', uri, titanium.start)).length, 1)
  assert.doesNotMatch(await hoverText(doc, titanium), /listed only/)
  await vscode.commands.executeCommand('undo')
  assert.equal(doc.getText(), original)
  assert.match(await hoverText(doc, titanium), /listed only/)

  await exerciseWording(editor, original, 'even more preferably', 'even more pre')
  await exerciseWording(editor, original, 'For example', 'For ex')
  const claimNumber = passage(doc, 'of claim 1').end.translate(0, -1)
  assert.ok(targetRange((await run('Definition', uri, claimNumber))[0]).isEqual(symbols[6].selectionRange))
  const numbers = await run('CompletionItem', uri, claimNumber)
  assert.ok(numbers.items.some(item => item.label === 'Claim 1'))
  assert.ok(numbers.items.every(item => item.detail !== 'Specification wording'))
  assert.equal(doc.isDirty, fromCommand)
  assert.equal(diagnostics(doc).length, 0)
  assert.equal(vscode.workspace.isTrusted, false)
  console.log('Specification measurements, alternatives, definitions, wording and undo passed in', uri.scheme)
}

exports.run = async () => {
  const folder = process.env.US_PATENT_TEST_SAMPLES
  assert.equal(vscode.workspace.workspaceFolders?.[0].uri.fsPath, folder)
  assert.equal(vscode.workspace.isTrusted, false, 'Expected a workspace in Restricted Mode')
  const extension = vscode.extensions.getExtension(`${manifest.publisher}.${manifest.name}`)
  assert.ok(extension)
  assert.equal(extension.packageJSON.capabilities?.untrustedWorkspaces?.supported, true)
  assert.equal(extension.packageJSON.capabilities?.virtualWorkspaces, false)
  const other = await vscode.workspace.openTextDocument(path.join(folder, 'other.txt'))
  await vscode.window.showTextDocument(other)
  const scratch = await vscode.workspace.openTextDocument({ language: 'plaintext', content: other.getText() })
  await vscode.window.showTextDocument(scratch, { preview: false })
  assert.equal(other.languageId, 'plaintext')
  checkDefaults(other)
  assert.equal((await run('DocumentSymbol', other.uri))?.length ?? 0, 0)
  assert.equal(diagnostics(other).length, 0)
  assert.equal(extension.isActive, false, 'Plain text must not start the extension')

  // Exercise each activation event first in one of the isolated profiles.
  const foreign = await vscode.workspace.openTextDocument(path.join(folder, 'other.jppat'))
  await vscode.window.showTextDocument(foreign, { preview: false })
  assert.equal(foreign.languageId, 'plaintext')
  assert.equal((await run('DocumentSymbol', foreign.uri))?.length ?? 0, 0)
  assert.equal(diagnostics(foreign).length, 0)
  assert.equal(extension.isActive, false, 'A .jppat file must not start the US extension')
  if (process.env.US_PATENT_TEST_START === 'specification') {
    await exerciseSpecification(extension, folder, true)
    checkCommands(extension)
    checkServer(extension)
    console.log('Heme US Patent passed cold specification activation, range and material review, completion and undo')
    return
  }
  if (process.env.US_PATENT_TEST_START === 'command') {
    await openExamples(extension, folder)
    checkCommands(extension)
    checkServer(extension)
    assert.equal(vscode.workspace.isTrusted, false)
    console.log('Heme US Patent passed cold commands, unsaved examples, scoped defaults, Quick Fixes and undo')
    return
  }
  const file = path.join(folder, `dew.${sample.ext}`)
  const doc = await vscode.workspace.openTextDocument(file)
  assert.equal(doc.languageId, sample.id)
  await vscode.window.showTextDocument(doc, { preview: false })
  await waitFor(() => extension.isActive, `Opening .${sample.ext} must activate the extension`)
  await waitFor(() => diagnostics(doc).length === 1, `Expected a warning in .${sample.ext}`)
  checkServer(extension)
  await switchModes(other)
  await restartServer(extension, doc)
  await switchModes(scratch)
  checkServer(extension)
  await checkScheme()
  checkCommands(extension)
  // Even a mismatched language sent by a client cannot activate analysis
  // for this conflicting filename. The fixture contains valid US claim text.
  const mismatched = await vscode.languages.setTextDocumentLanguage(foreign, sample.id)
  await vscode.window.showTextDocument(mismatched)
  assert.equal((await run('DocumentSymbol', mismatched.uri))?.length ?? 0, 0)
  assert.equal(diagnostics(mismatched).length, 0)
  const number = mismatched.positionAt(mismatched.getText().indexOf('9'))
  assert.deepEqual(await fixes(mismatched, new vscode.Range(number, number.translate(0, 1))), [])
  assert.equal((await run('Definition', mismatched.uri, new vscode.Position(0, 0)))?.length ?? 0, 0)
  assert.equal((await run('Reference', mismatched.uri, new vscode.Position(0, 0)))?.length ?? 0, 0)
  assert.equal((await run('InlayHint', mismatched.uri, new vscode.Range(0, 0, 0, 0)))?.length ?? 0, 0)
  await vscode.languages.setTextDocumentLanguage(mismatched, 'plaintext')
  checkDefaults(doc)
  await exercise(doc)
  await exerciseSpecification(extension, folder, false)
  assert.equal(vscode.workspace.isTrusted, false)
  console.log('Heme US Patent passed Restricted Mode, server restart, language switching, navigation, completion, edits and Quick Fixes')
}
