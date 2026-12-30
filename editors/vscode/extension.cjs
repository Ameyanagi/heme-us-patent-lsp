const { readFile } = require('node:fs/promises')
const path = require('node:path')
const vscode = require('vscode')
const { LanguageClient, RevealOutputChannelOn, State, TransportKind } = require('vscode-languageclient/node')

const language = 'heme-patent-us'
const documentSelector = [
  { language, scheme: 'file' },
  { language, scheme: 'untitled' }
]

async function openExample() {
  const content = await readFile(path.join(__dirname, 'examples', 'dew.uspat'), 'utf8')
  const doc = await vscode.workspace.openTextDocument({ language, content })
  await vscode.window.showTextDocument(doc, { preview: false })
}

function showState(status, state) {
  const starting = state === State.Starting
  const active = state === State.Running
  const { Information, Warning } = vscode.LanguageStatusSeverity
  status.busy = starting
  status.severity = starting || active ? Information : Warning
  status.text = starting ? 'Heme US Patent starting' : active ? 'Heme US Patent active' : 'Heme US Patent stopped'
  status.detail = starting || active
    ? 'Local structural checks for claim references in this draft.'
    : 'Local structural checks are unavailable. See Heme US Patent in Output.'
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
  context.subscriptions.push(vscode.commands.registerCommand('heme-us-patent.openExample', openExample))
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
  try {
    await client.start()
  } catch {
    showState(status, State.StartFailed)
  }
}

exports.deactivate = () => client?.needsStop() ? client.stop() : undefined
