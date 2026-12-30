const { readFile } = require('node:fs/promises')
const path = require('node:path')
const vscode = require('vscode')
const { LanguageClient, RevealOutputChannelOn, State, TransportKind } = require('vscode-languageclient/node')

const language = 'heme-patent-us'
const messages = /^ja(?:-|$)/i.test(vscode.env.language) ? require('./package.nls.ja.json') : require('./package.nls.json')
const documentSelector = [
  { language, scheme: 'file' },
  { language, scheme: 'untitled' }
]

// Both commands select bundled text. Arguments from a keybinding or another
// extension cannot provide a file, workspace URI or command to run.
async function openExample(file, focus) {
  const content = await readFile(path.join(__dirname, 'examples', file), 'utf8')
  const doc = await vscode.workspace.openTextDocument({ language, content })
  const editor = await vscode.window.showTextDocument(doc, { preview: false })
  if (!focus) return
  const at = doc.getText().indexOf(focus)
  if (at < 0) return
  const point = doc.positionAt(at)
  editor.selection = new vscode.Selection(point, point)
  editor.revealRange(editor.selection, vscode.TextEditorRevealType.InCenter)
}

function showState(status, state) {
  // The language selector also matches a manual override of a .jppat file.
  // VS Code has already decoded the path and separated the query/fragment.
  const excluded = vscode.window.activeTextEditor?.document.uri.path.toLowerCase().endsWith('.jppat')
  const starting = state === State.Starting
  const active = state === State.Running
  const { Information, Warning } = vscode.LanguageStatusSeverity
  status.busy = starting && !excluded
  status.severity = excluded || starting || active ? Information : Warning
  const key = excluded ? 'excluded' : starting ? 'starting' : active ? 'active' : 'stopped'
  status.text = messages[`status.${key}`]
  status.detail = excluded ? messages['status.conflict']
    : starting || active ? messages['status.detail'] : messages['status.unavailable']
}

// Every fix applies to this one draft. Discard a late response if the
// editor changed versions or languages while the client converted its edit.
async function provideCodeActions(document, range, context, token, next) {
  const version = document.version
  const language = document.languageId
  const actions = await next(document, range, context, token)
  if (token.isCancellationRequested || document.isClosed || document.version !== version ||
      document.languageId !== language) return []
  return actions
}

// The client library forces notifications on startup failure even with
// revealOutputChannelOn set to Never. Keep errors in Output and Language Status.
class DraftClient extends LanguageClient {
  error(message, data) {
    super.error(message, data, false)
  }
}

let client

exports.activate = async context => {
  context.subscriptions.push(
    vscode.commands.registerCommand('heme-us-patent.openExample', () => openExample('dew.uspat')),
    vscode.commands.registerCommand('heme-us-patent.openSpecification', () => openExample('collector.uspat', 'even more preferably'))
  )
  const status = vscode.languages.createLanguageStatusItem('heme-us-patent', documentSelector)
  context.subscriptions.push(status)
  status.name = 'Heme US Patent'
  showState(status, State.Starting)

  const binary = process.platform === 'win32' ? 'heme-us-patent-lsp.exe' : 'heme-us-patent-lsp'
  const command = path.join(__dirname, 'bin', binary)
  client = new DraftClient(
    'heme-us-patent', 'Heme US Patent',
    { command, transport: TransportKind.stdio, options: { cwd: path.dirname(command) } },
    {
      documentSelector,
      middleware: { provideCodeActions },
      revealOutputChannelOn: RevealOutputChannelOn.Never,
      initializationFailedHandler: () => false
    }
  )
  context.subscriptions.push(client.onDidChangeState(({ newState }) => showState(status, newState)))
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(() => showState(status, client.state)))
  try {
    await client.start()
  } catch {
    showState(status, State.StartFailed)
  }
}

exports.deactivate = () => client?.needsStop() ? client.stop() : undefined
