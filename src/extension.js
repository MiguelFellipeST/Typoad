const vscode = require('vscode');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const S = require('./state');
const artes = require('./artes');

const KEY = 'typoad.state';
let persist;
const IDLE_MS = 5 * 60 * 1000;

function activate(context) {
  let state = S.load(context.globalState.get(KEY));
  let preview = null;
  let view;
  let ready = false;
  let pending = [];
  let sleeping = false;
  let lastActive = Date.now();
  let sessionStart = Date.now();
  let lastRender = 0;
  let lastTick = Date.now();
  let errors = 0;
  let diagTimer;

  // atalhos
  const config = () => vscode.workspace.getConfiguration('typoad');
  const save = () => context.globalState.update(KEY, state);
  persist = save;
  const shown = () => (preview ? preview.stage : S.stage(state.typed));

  // barra de status
  const bar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 0);
  bar.command = 'typoad.show';
  bar.show();

  function progressText() {
    const next = S.STAGES[S.stage(state.typed) + 1];
    const n = x => x.toLocaleString('en-US');
    return next ? `${n(state.typed)}/${n(next.at)} to ${next.name.toLowerCase()}` : `${n(state.typed)} letters eaten`;
  }

  // painel
  function render() {
    bar.text = S.face(state, sleeping);
    bar.tooltip = `${state.name}, ${S.STAGES[S.stage(state.typed)].name.toLowerCase()}\n${progressText()}\nFlies: ${state.flies}`;
    if (view) view.title = state.name;
    if (!view || !ready) return;
    view.webview.postMessage({
      type: 'state',
      name: state.name,
      food: Math.round(state.food),
      mood: Math.round(state.mood),
      energy: Math.round(state.energy),
      flies: state.flies,
      stage: shown(),
      stageName: S.STAGES[shown()].name,
      progress: preview ? preview.progress : S.progress(state.typed),
      progressText: (preview ? 'preview, ' : '') + progressText(),
      sleeping,
      errors,
      talk: config().get('speechBubbles'),
      size: config().get('size'),
    });
  }

  function emit(name) {
    if (view && ready) view.webview.postMessage({type: 'event', name});
  }

  function change(fn) {
    const result = fn();
    render();
    return result;
  }

  // acordar
  function activity() {
    const now = Date.now();
    if (now - lastActive > IDLE_MS) sessionStart = now;
    lastActive = now;
    if (sleeping) {
      sleeping = false;
      render();
      emit('wake');
    }
  }

  // botoes
  function act(name) {
    activity();
    const event = change(() => S[name](state, shown()));
    save();
    if (ready) emit(event);
    else pending.push(event);
  }

  const fromCommand = name => async () => {
    await vscode.commands.executeCommand('typoad.view.focus');
    act(name);
  };

  // webview
  function draw() {
    ready = false;
    const media = vscode.Uri.joinPath(context.extensionUri, 'media');
    const pack = artes.carregar(path.join(media.fsPath, 'sprites'), config().get('color'));
    if (pack.erros.length) vscode.window.showWarningMessage(`Typoad: ${pack.erros.join('; ')}.`);
    view.webview.html = html(view.webview, media, pack.imagens);
  }

  const provider = {
    resolveWebviewView(v) {
      view = v;
      const media = vscode.Uri.joinPath(context.extensionUri, 'media');
      v.webview.options = {enableScripts: true, localResourceRoots: [media]};
      v.webview.onDidReceiveMessage(m => {
        if (m.type === 'ready') {
          ready = true;
          render();
          pending.forEach(emit);
          pending = [];
        } else if (['pet', 'feed', 'play'].includes(m.type)) {
          act(m.type);
        }
      });
      v.onDidDispose(() => {
        if (view === v) {
          view = undefined;
          ready = false;
        }
      });
      draw();
    },
  };

  function countErrors() {
    let n = 0;
    for (const [, list] of vscode.languages.getDiagnostics()) {
      for (const d of list) if (d.severity === vscode.DiagnosticSeverity.Error) n++;
    }
    return n;
  }

  // erros
  function onDiagnostics() {
    clearTimeout(diagTimer);
    diagTimer = setTimeout(() => {
      const now = countErrors();
      const before = errors;
      errors = now;
      if (before > 0 && now === 0) {
        change(() => S.errorsFixed(state));
        emit('fixed');
      } else if (before === 0 && now > 0) {
        render();
        emit('error');
      } else if (before !== now) {
        render();
      }
    }, 1000);
  }

  // tempo
  const timer = setInterval(() => {
    const now = Date.now();
    const minutes = Math.min(5, (now - lastTick) / 60000);
    lastTick = now;
    if (!sleeping && now - lastActive > IDLE_MS) {
      sleeping = true;
      emit('sleep');
    }
    S.tick(state, minutes, sleeping, now);

    const limit = config().get('breakReminder');
    if (!sleeping && limit > 0 && now - sessionStart > limit * 60000) {
      sessionStart = now;
      emit('break');
    }
    render();
    save();
  }, 30000);

  // comandos
  context.subscriptions.push(
    bar,
    {
      dispose: () => {
        clearInterval(timer);
        clearTimeout(diagTimer);
      },
    },
    vscode.window.registerWebviewViewProvider('typoad.view', provider),
    vscode.commands.registerCommand('typoad.show', () => vscode.commands.executeCommand('typoad.view.focus')),
    vscode.commands.registerCommand('typoad.pet', fromCommand('pet')),
    vscode.commands.registerCommand('typoad.feed', fromCommand('feed')),
    vscode.commands.registerCommand('typoad.play', fromCommand('play')),
    vscode.commands.registerCommand('typoad.rename', async () => {
      const name = await vscode.window.showInputBox({
        title: 'Name your toad',
        value: state.name,
        validateInput: t => (t.trim().length < 1 || t.trim().length > 16 ? 'Use 1 to 16 characters.' : undefined),
      });
      if (!name) return;
      state.name = name.trim();
      render();
      save();
    }),
    vscode.commands.registerCommand('typoad.color', async () => {
      const current = config().get('color');
      const names = ['brown', ...artes.cores(vscode.Uri.joinPath(context.extensionUri, 'media', 'sprites').fsPath)];
      const items = names.map(value => {
        const label = value[0].toUpperCase() + value.slice(1);
        return {label: value === current ? `$(check) ${label}` : label, value};
      });
      const pick = await vscode.window.showQuickPick(items, {title: 'Toad color'});
      if (pick) await config().update('color', pick.value, vscode.ConfigurationTarget.Global);
    }),
    vscode.commands.registerCommand('typoad.size', async () => {
      const current = config().get('size');
      const items = [
        {label: 'Auto', description: 'fits the panel', value: 'auto'},
        {label: 'Small', value: 'small'},
        {label: 'Medium', value: 'medium'},
        {label: 'Large', value: 'large'},
      ];
      const pick = await vscode.window.showQuickPick(
        items.map(x => (x.value === current ? {...x, label: `$(check) ${x.label}`} : x)),
        {title: 'Typoad size'},
      );
      if (pick) await config().update('size', pick.value, vscode.ConfigurationTarget.Global);
    }),
    vscode.commands.registerCommand('typoad.toggleBlocks', async () => {
      const on = !config().get('eatPastedText');
      await config().update('eatPastedText', on, vscode.ConfigurationTarget.Global);
      vscode.window.showInformationMessage(
        on ? 'Typoad now eats the text you paste. *opens mouth*' : 'Typoad stopped eating pasted text.',
      );
    }),
    vscode.commands.registerCommand('typoad.reloadArt', async () => {
      await vscode.commands.executeCommand('typoad.view.focus');
      if (view) draw();
    }),
    vscode.commands.registerCommand('typoad.reset', async () => {
      const ok = await vscode.window.showWarningMessage(
        `Start over? ${state.name} goes back to being an egg and loses its name and flies.`,
        {modal: true},
        'Start over',
      );
      if (ok !== 'Start over') return;
      state = S.fresh();
      preview = null;
      render();
      save();
    }),
    vscode.commands.registerCommand('typoad.preview', async () => {
      const items = [{label: 'Back to normal', description: 'shows your real progress', value: null}];
      S.STAGES.forEach(({name}, stage) => {
        if (stage > 1) items.push({label: name, value: {stage, progress: 0}});
        else
          for (let i = 0; i < 4; i++) items.push({label: `${name} ${i + 1}`, value: {stage, progress: i / 4 + 0.05}});
      });
      const pick = await vscode.window.showQuickPick(items, {
        title: 'Preview another stage',
        placeHolder: 'Just a peek: your progress stays the same',
      });
      if (!pick) return;
      preview = pick.value;
      await vscode.commands.executeCommand('typoad.view.focus');
      render();
    }),
    vscode.workspace.onDidChangeTextDocument(e => {
      const active = vscode.window.activeTextEditor;
      if (!active || e.document !== active.document || !e.contentChanges.length) return;
      if (!['file', 'untitled', 'vscode-remote', 'vscode-notebook-cell'].includes(e.document.uri.scheme)) return;
      activity();
      if (e.reason) return; // desfazer
      const stage = S.stage(state.typed);
      const flies = state.flies;
      const {text} = e.contentChanges[0];
      const blocks = config().get('eatPastedText');
      const letters = S.type(state, text, blocks);
      if (S.stage(state.typed) > stage) {
        preview = null;
        save();
      }
      const now = Date.now();
      if (S.stage(state.typed) > stage || state.flies !== flies || now - lastRender > 500) {
        lastRender = now;
        render();
      }
      if (state.flies > flies) emit('newFly');
      if (!letters || !view || !ready) return;
      if (blocks && S.isBlock(text)) view.webview.postMessage({type: 'block', text: text.slice(0, 400)});
      else view.webview.postMessage({type: 'letters', text: letters});
    }),
    vscode.workspace.onDidSaveTextDocument(() => {
      activity();
      change(() => S.saved(state));
      emit('save');
    }),
    vscode.window.onDidChangeActiveTextEditor(activity),
    vscode.window.onDidChangeTextEditorSelection(activity),
    vscode.languages.onDidChangeDiagnostics(onDiagnostics),
    vscode.workspace.onDidChangeConfiguration(e => {
      if (e.affectsConfiguration('typoad.color') && view) draw();
      else if (e.affectsConfiguration('typoad')) render();
    }),
  );

  errors = countErrors();
  render();
}

function html(webview, media, images) {
  const nonce = crypto.randomBytes(16).toString('base64');
  const settings = JSON.parse(fs.readFileSync(path.join(media.fsPath, 'sprites', 'ajustes.json'), 'utf8'));
  const data = JSON.stringify({fases: artes.FASES, imagens: images, ajustes: settings});
  const uri = f => webview.asWebviewUri(vscode.Uri.joinPath(media, f));
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src ${webview.cspSource}; font-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${uri('pet.css')}">
</head>
<body>
<main>
  <div id="scene">
    <canvas id="stage" role="img" aria-label="Toad"></canvas>
    <p id="bubble" role="status" hidden></p>
  </div>
  <div id="actions">
    <button id="pet">Pet</button>
    <button id="feed">Fly <span id="flies">0</span></button>
    <button id="play">Ball</button>
  </div>
  <div id="stats">
    <label for="food">Food</label><meter id="food" min="0" max="100" low="30" value="0"></meter>
    <label for="mood">Mood</label><meter id="mood" min="0" max="100" low="30" value="0"></meter>
    <label for="energy">Energy</label><meter id="energy" min="0" max="100" low="30" value="0"></meter>
    <label for="growth" id="stageName">Egg</label><meter id="growth" min="0" max="1" value="0"></meter>
    <span id="growthText"></span>
  </div>
</main>
<script nonce="${nonce}" id="artes" type="application/json">${data}</script>
<script nonce="${nonce}" src="${uri('pet.js')}"></script>
</body>
</html>`;
}

module.exports = {activate, deactivate: () => persist && persist()};
