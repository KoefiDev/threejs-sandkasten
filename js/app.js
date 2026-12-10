/* ============================================================
   three.js sandbox – app
   ------------------------------------------------------------
   Classic script (not a module) so the page also works when
   opened by double-click via file://.
   ============================================================ */
(function () {
  'use strict';

  // ---------- Configuration ----------
  var THREE_VERSION = '0.170.0';

  // Libraries and example files live locally in vendor/ and assets/.
  // Two cases still need the CDN:
  //  • Page opened by double-click (file://) – browsers block local
  //    ES modules there.
  //  • "Save as HTML" – the file gets copied somewhere else.
  function abs(path) { return new URL(path, location.href).href; }
  var SOURCES = {
    local: {
      imports: {
        'three': abs('vendor/three/build/three.module.js'),
        'three/addons/': abs('vendor/three/examples/jsm/'),
        'lil-gui': abs('vendor/lil-gui/lil-gui.esm.js')
      },
      assets: abs('assets/')
    },
    cdn: {
      imports: {
        'three': 'https://cdn.jsdelivr.net/npm/three@' + THREE_VERSION + '/build/three.module.js',
        'three/addons/': 'https://cdn.jsdelivr.net/npm/three@' + THREE_VERSION + '/examples/jsm/',
        'lil-gui': 'https://cdn.jsdelivr.net/npm/lil-gui@0.20.0/dist/lil-gui.esm.js'
      },
      // assets/ mirrors the examples/ folder of the three.js repo
      assets: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r' + THREE_VERSION.split('.')[1] + '/examples/'
    }
  };
  var IS_FILE = location.protocol === 'file:';
  var STORAGE_KEY = 'threejs-sandbox:v3'; // bump to reset everyone's saved drafts
  var AUTORUN_DELAY = 900;
  var MAX_FILES = 8;

  var EXAMPLES = window.SANDBOX_EXAMPLES || [];

  // ---------- Helpers ----------
  function $(sel) { return document.querySelector(sel); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function debounce(fn, ms) {
    var t;
    return function () { clearTimeout(t); var a = arguments; t = setTimeout(function () { fn.apply(null, a); }, ms); };
  }
  function store(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* private mode etc. */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { return null; }
  }
  function findExample(id) {
    for (var i = 0; i < EXAMPLES.length; i++) if (EXAMPLES[i].id === id) return EXAMPLES[i];
    return null;
  }

  // ---------- State ----------
  var state = {
    exampleId: null,   // null = custom / shared code
    autoRun: true,
    files: [],         // { name, buffer }
    frame: null,
    lineOffset: 0,
    errorCount: 0
  };

  // ---------- Editor (Monaco, the editor from VS Code) ----------
  // Monaco loads asynchronously; until then `editor` is null and start()
  // has not run yet. The small adapter below is all the app talks to.

  // Type declarations for the sandbox's own global (shows up in IntelliSense)
  var SANDBOX_DTS = [
    'declare const sandbox: {',
    '  /** Waits for the newest file with this extension (dropped into the preview) and returns a URL for it. */',
    '  getFile(extension: string): Promise<string>;',
    '  /** Shorthand for sandbox.getFile(\'glb\'): waits for a .glb model and returns a URL for it. */',
    '  getModel(): Promise<string>;',
    '  /** URL of a file in the sandbox\'s assets/ folder, e.g. sandbox.asset(\'textures/equirectangular/venice_sunset_1k.hdr\'). */',
    '  asset(path: string): string;',
    '  /** Names of all files dropped into the preview. */',
    '  readonly files: string[];',
    '};'
  ].join('\n');

  var editor = null;
  var silent = false; // true while code is set programmatically

  function setCode(code) {
    silent = true;
    editor.setValue(code); // also resets the undo history
    silent = false;
  }

  function initEditor(done) {
    // absolute path: the IntelliSense web worker resolves it from its own location
    window.require.config({ paths: { vs: abs('vendor/monaco/vs') } });
    // German UI texts for menus and tooltips, then the editor itself
    window.require(['vs/nls.messages.de'], function () {
      window.require(['vs/editor/editor.main'], function () { createEditor(); done(); });
    }, function () {
      window.require(['vs/editor/editor.main'], function () { createEditor(); done(); });
    });
  }

  function createEditor() {
    var ts = monaco.languages.typescript;
    var js = ts.javascriptDefaults;
    js.setCompilerOptions({
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.NodeJs,
      allowJs: true,
      checkJs: false,              // type errors would be too noisy for beginners
      allowNonTsExtensions: true,
      lib: ['esnext', 'dom', 'dom.iterable']
    });
    js.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
      diagnosticCodesToIgnore: [1375, 1378, 80001, 80005, 7016] // top-level await, CommonJS hints, untyped modules
    });
    js.setEagerModelSync(true);

    var types = window.SANDBOX_TYPES || {};
    Object.keys(types).forEach(function (path) { js.addExtraLib(types[path], path); });
    js.addExtraLib(SANDBOX_DTS, 'file:///sandbox-globals.d.ts');

    defineThemes();
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    function themeName() { return dark.matches ? 'sandbox-dark' : 'sandbox-light'; }
    if (dark.addEventListener) dark.addEventListener('change', function () { monaco.editor.setTheme(themeName()); });

    var model = monaco.editor.createModel('', 'javascript', monaco.Uri.parse('file:///main.js'));
    var ed = monaco.editor.create($('#editor'), {
      model: model,
      theme: themeName(),
      automaticLayout: true,
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-code'),
      fontSize: 13.5,
      lineHeight: 22,
      tabSize: 2,
      insertSpaces: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fixedOverflowWidgets: true,
      renderLineHighlight: 'line',
      quickSuggestions: { other: true, comments: false, strings: false },
      suggest: { showWords: false },
      padding: { top: 8 }
    });

    ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, function () { runManual(); });
    ed.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, function () { save(true); });

    var errorDecorations = ed.createDecorationsCollection();

    editor = {
      getValue: function () { return model.getValue(); },
      setValue: function (code) { model.setValue(code); },
      onChange: function (fn) { model.onDidChangeContent(fn); },
      lineCount: function () { return model.getLineCount(); },
      scrollToTop: function () { ed.setScrollTop(0); ed.setPosition({ lineNumber: 1, column: 1 }); },
      goToLine: function (line) {
        ed.revealLineInCenter(line);
        ed.setPosition({ lineNumber: line, column: 1 });
        ed.focus();
      },
      // Runtime errors: red line + squiggle with the message on hover
      markError: function (line, message) {
        var current = errorDecorations.getRanges().map(function (r) {
          return { range: r, options: { isWholeLine: true, className: 'error-line', linesDecorationsClassName: 'error-line-gutter' } };
        });
        current.push({ range: new monaco.Range(line, 1, line, 1), options: { isWholeLine: true, className: 'error-line', linesDecorationsClassName: 'error-line-gutter' } });
        errorDecorations.set(current);
        var markers = monaco.editor.getModelMarkers({ owner: 'runtime' });
        markers.push({
          severity: monaco.MarkerSeverity.Error,
          message: message,
          startLineNumber: line, startColumn: model.getLineFirstNonWhitespaceColumn(line) || 1,
          endLineNumber: line, endColumn: model.getLineMaxColumn(line)
        });
        monaco.editor.setModelMarkers(model, 'runtime', markers);
      },
      clearErrors: function () {
        errorDecorations.clear();
        monaco.editor.setModelMarkers(model, 'runtime', []);
      }
    };
  }

  function defineThemes() {
    monaco.editor.defineTheme('sandbox-dark', {
      base: 'vs-dark', inherit: true,
      rules: [
        { token: 'comment', foreground: '6f7380', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'ff8fc8' },
        { token: 'string', foreground: '9fdc8c' },
        { token: 'number', foreground: 'ffb46b' },
        { token: 'type', foreground: '7cb7ff' }
      ],
      colors: {
        'editor.background': '#16171a',
        'editorGutter.background': '#16171a',
        'editor.lineHighlightBackground': '#ffffff08',
        'editorLineNumber.foreground': '#4f525b',
        'editorCursor.foreground': '#ff7a45',
        'editor.selectionBackground': '#ff7a4538'
      }
    });
    monaco.editor.defineTheme('sandbox-light', {
      base: 'vs', inherit: true,
      rules: [
        { token: 'comment', foreground: '8a8578', fontStyle: 'italic' },
        { token: 'keyword', foreground: 'b42e7a' },
        { token: 'string', foreground: '2d7d46' },
        { token: 'number', foreground: 'b35c00' },
        { token: 'type', foreground: '1f5fbf' }
      ],
      colors: {
        'editor.background': '#fbfaf8',
        'editorGutter.background': '#fbfaf8',
        'editor.lineHighlightBackground': '#00000008',
        'editorLineNumber.foreground': '#a8a49c',
        'editorCursor.foreground': '#1d1c1a',
        'editor.selectionBackground': '#e8622c2e'
      }
    });
  }

  // ---------- Bridge (runs INSIDE the preview page) ----------
  // This function is copied into the preview as text. It captures
  // console.* and errors and provides window.sandbox.
  function bridge(cfg) {
    var inSandbox = window.parent !== window;
    function post(msg) {
      if (!inSandbox) return;
      msg.__sandbox = true;
      try { parent.postMessage(msg, '*'); } catch (e) { /* e.g. value not cloneable */ }
    }

    // --- Make values readable for the console ---
    function fmt(v, depth) {
      depth = depth || 0;
      if (v === null) return 'null';
      if (v === undefined) return 'undefined';
      var t = typeof v;
      if (t === 'string') return depth ? JSON.stringify(v) : v;
      if (t === 'number' || t === 'boolean' || t === 'bigint') return String(v);
      if (t === 'function') return 'ƒ ' + (v.name || 'anonym') + '()';
      if (t === 'symbol') return v.toString();
      if (v instanceof Error) return v.name + ': ' + v.message;
      if (v.isVector2) return 'Vector2(' + r(v.x) + ', ' + r(v.y) + ')';
      if (v.isVector3) return 'Vector3(' + r(v.x) + ', ' + r(v.y) + ', ' + r(v.z) + ')';
      if (v.isEuler) return 'Euler(' + r(v.x) + ', ' + r(v.y) + ', ' + r(v.z) + ')';
      if (v.isColor) return 'Color(#' + v.getHexString() + ')';
      if (v.isObject3D) return v.type + (v.name ? ' "' + v.name + '"' : '') + ' {' + v.children.length + ' Kinder}';
      if (v.isMaterial || v.isBufferGeometry || v.isTexture) return v.type + (v.name ? ' "' + v.name + '"' : '');
      if (typeof Element !== 'undefined' && v instanceof Element) return '<' + v.tagName.toLowerCase() + '>';
      if (depth > 1) return Array.isArray(v) ? '[…]' : '{…}';
      try {
        if (Array.isArray(v)) {
          var items = v.slice(0, 20).map(function (x) { return fmt(x, depth + 1); });
          return '[' + items.join(', ') + (v.length > 20 ? ', … (' + v.length + ')' : '') + ']';
        }
        var keys = Object.keys(v).slice(0, 12);
        var name = v.constructor && v.constructor.name && v.constructor.name !== 'Object' ? v.constructor.name + ' ' : '';
        return name + '{ ' + keys.map(function (k) { return k + ': ' + fmt(v[k], depth + 1); }).join(', ') + (Object.keys(v).length > 12 ? ', …' : '') + ' }';
      } catch (e) { return String(v); }
    }
    function r(n) { return Math.round(n * 1000) / 1000; }

    ['log', 'info', 'warn', 'error', 'debug'].forEach(function (level) {
      var orig = console[level] ? console[level].bind(console) : function () {};
      console[level] = function () {
        orig.apply(null, arguments);
        var parts = [];
        for (var i = 0; i < arguments.length; i++) parts.push(fmt(arguments[i]));
        post({ type: 'console', level: level, text: parts.join(' ') });
      };
    });

    // --- Errors ---
    window.addEventListener('error', function (e) {
      if (e.target && e.target !== window) {
        // An element (e.g. the module script) failed to load
        if (e.target.tagName === 'SCRIPT') {
          post({ type: 'error', message: 'Ein import konnte nicht geladen werden. Stimmt der Pfad hinter "from"?' });
        }
        return;
      }
      post({ type: 'error', message: e.message || String(e.error), line: e.lineno, col: e.colno, stack: e.error && e.error.stack });
    }, true);
    // GPU overload (too many lights, huge shadow maps, ...): the browser kills the WebGL context
    window.addEventListener('webglcontextlost', function () { post({ type: 'context-lost' }); }, true);

    window.addEventListener('unhandledrejection', function (e) {
      var x = e.reason;
      var msg = x && x.message ? x.message : String(x);
      if (x && x.target && x.target.responseURL !== undefined) msg = 'Datei konnte nicht geladen werden: ' + (x.target.responseURL || '(unbekannt)');
      post({ type: 'error', message: msg, stack: x && x.stack });
    });

    // --- Files & window.sandbox ---
    var files = [];
    var waiters = [];
    var received = !inSandbox;
    var hint = null;

    function find(ext) {
      for (var i = files.length - 1; i >= 0; i--) {
        if (files[i].name.toLowerCase().slice(-ext.length - 1) === '.' + ext) return files[i];
      }
      return null;
    }
    function urlFor(f) {
      if (!f.url) f.url = URL.createObjectURL(new Blob([f.buffer]));
      return f.url;
    }
    function flush() {
      waiters = waiters.filter(function (w) {
        var f = find(w.ext);
        if (f) { w.resolve(urlFor(f)); return false; }
        return true;
      });
      if (waiters.length && received) showHint(waiters[0].ext); else hideHint();
    }
    function addLocal(file) {
      file.arrayBuffer().then(function (buf) {
        files.push({ name: file.name, buffer: buf });
        post({ type: 'file-picked', name: file.name, buffer: buf });
        flush();
      });
    }
    function showHint(ext) {
      if (hint) { hint.querySelector('b').textContent = '.' + ext; return; }
      hint = document.createElement('div');
      hint.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#0e0e11;color:#e8e6e1;font:15px/1.5 system-ui,sans-serif;z-index:99999;text-align:center';
      hint.innerHTML = '<div style="border:2px dashed #ff7a45;border-radius:14px;padding:28px 36px;max-width:80%">' +
        '<div style="font-size:17px;margin-bottom:6px">Zieh eine <b></b>-Datei hierher</div>' +
        '<div style="color:#9a978f;margin-bottom:14px">z.B. ein Export aus Blender</div>' +
        '<label style="display:inline-block;background:#ff7a45;color:#1b0d05;font-weight:600;padding:7px 14px;border-radius:8px;cursor:pointer">Datei auswählen<input type="file" style="display:none"></label></div>';
      hint.querySelector('b').textContent = '.' + ext;
      var input = hint.querySelector('input');
      input.accept = '.' + ext;
      input.addEventListener('change', function () { if (input.files[0]) addLocal(input.files[0]); });
      (document.body || document.documentElement).appendChild(hint);
    }
    function hideHint() { if (hint) { hint.remove(); hint = null; } }

    if (!inSandbox) {
      // Standalone page: accept drag & drop right here
      window.addEventListener('dragover', function (e) { e.preventDefault(); });
      window.addEventListener('drop', function (e) {
        e.preventDefault();
        for (var i = 0; i < e.dataTransfer.files.length; i++) addLocal(e.dataTransfer.files[i]);
      });
    }

    window.addEventListener('message', function (e) {
      var d = e.data;
      if (!d || !d.__sandbox || d.type !== 'files') return;
      files = d.files.slice();
      received = true;
      flush();
    });

    window.sandbox = {
      /** Waits for the newest file with this extension and returns a URL. */
      getFile: function (ext) {
        ext = String(ext || '').replace(/^\./, '').toLowerCase();
        return new Promise(function (resolve) {
          var f = find(ext);
          if (f) return resolve(urlFor(f));
          waiters.push({ ext: ext, resolve: resolve });
          if (received) showHint(ext);
        });
      },
      /** Shorthand for sandbox.getFile('glb') */
      getModel: function () { return this.getFile('glb'); },
      /** URL of a file in the sandbox's assets/ folder */
      asset: function (path) { return cfg.assets + String(path).replace(/^\.?\/+/, ''); },
      /** Names of all loaded files */
      get files() { return files.map(function (f) { return f.name; }); }
    };

    post({ type: 'ready' });
  }

  var FRAME_CSS = 'html,body{margin:0;height:100%;overflow:hidden;background:#0b0b0d;color:#e8e6e1;font-family:system-ui,sans-serif}canvas{display:block}';

  function buildDocument(code, standalone) {
    var src = standalone || IS_FILE ? SOURCES.cdn : SOURCES.local;
    var safe = code.replace(/<\/script/gi, '<\\/script');
    var head =
      '<!doctype html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
      '<title>three.js Szene</title>\n' +
      '<style>' + FRAME_CSS + '</style>\n' +
      '<script type="importmap">' + JSON.stringify({ imports: src.imports }) + '</script>\n' +
      '<script>(' + bridge.toString() + ')(' + JSON.stringify({ assets: src.assets }) + ');</script>\n' +
      '</head>\n<body>\n<script type="module">\n';
    return {
      html: head + safe + '\n</script>\n</body>\n</html>\n',
      offset: head.split('\n').length - 1
    };
  }

  // ---------- Run ----------
  // Explicit runs (button, Ctrl+Enter) lift the crash guard
  function runManual() {
    setCrashed(false);
    state.autoRunBlocked = false;
    run();
  }

  function run() {
    if (!editor) return; // editor still loading
    clearErrors();
    clearConsole(true);
    setStatus('loading', 'Läuft …');

    var doc = buildDocument(editor.getValue());
    state.lineOffset = doc.offset;

    var host = $('#preview-host');
    if (state.frame) state.frame.remove(); // frees the old WebGL context
    var frame = document.createElement('iframe');
    frame.title = 'Vorschau';
    frame.setAttribute('allow', 'fullscreen; xr-spatial-tracking');
    frame.srcdoc = doc.html;
    frame.addEventListener('load', function () {
      if (state.frame === frame && $('#status').dataset.state !== 'error') setStatus('ok', 'Läuft');
    });
    host.insertBefore(frame, host.firstChild);
    state.frame = frame;
  }

  window.addEventListener('message', function (e) {
    if (!state.frame || e.source !== state.frame.contentWindow) return;
    var d = e.data;
    if (!d || !d.__sandbox) return;

    if (d.type === 'ready') {
      e.source.postMessage({ __sandbox: true, type: 'files', files: state.files }, '*');
    } else if (d.type === 'console') {
      addLog(d.level, d.text, null, d.level === 'error' ? explain(d.text) : '');
    } else if (d.type === 'error') {
      reportError(d);
    } else if (d.type === 'file-picked') {
      addFileData(d.name, d.buffer, false);
    } else if (d.type === 'context-lost') {
      onContextLost();
    }
  });

  // ---------- Crash guard ----------
  // After a GPU crash, browsers may block WebGL for the page. Re-running the
  // same code on reload would crash again, so remember it and don't auto-run.
  var CRASH_KEY = STORAGE_KEY + ':crashed';
  function setCrashed(v) {
    try { v ? localStorage.setItem(CRASH_KEY, '1') : localStorage.removeItem(CRASH_KEY); } catch (e) { /* ignore */ }
  }
  function wasCrashed() {
    try { return localStorage.getItem(CRASH_KEY) === '1'; } catch (e) { return false; }
  }
  function onContextLost() {
    setCrashed(true);
    state.autoRunBlocked = true;
    setStatus('error', 'Grafikkarte überlastet');
    addLog('error', 'WebGL-Kontext verloren: Die Grafikkarte war mit der Szene überlastet.', null,
      'Häufige Ursachen: sehr viele Lichter (v.a. RectAreaLight oder Lichter mit Schatten) oder riesige Schatten-Auflösungen. ' +
      'Code anpassen und dann manuell ausführen. Meldet der Browser danach „context could not be created“: Tab schließen und neu öffnen, notfalls den Browser neu starten.');
  }

  function reportError(d) {
    var line = null;
    if (d.line) {
      var l = d.line - state.lineOffset;
      if (l >= 1 && l <= editor.lineCount()) line = l;
    }
    if (!line && d.stack) {
      // Pull the line from the stack trace (about:srcdoc:LINE:COLUMN)
      var m = /about:srcdoc:(\d+):\d+/.exec(d.stack);
      if (m) {
        var l2 = parseInt(m[1], 10) - state.lineOffset;
        if (l2 >= 1 && l2 <= editor.lineCount()) line = l2;
      }
    }
    if (line) editor.markError(line, d.message);
    if (/WebGL context/i.test(d.message)) { setCrashed(true); state.autoRunBlocked = true; }
    setStatus('error', 'Fehler');
    addLog('error', d.message, line, explain(d.message));
  }

  // Turns common error messages into a (German) hint
  function explain(msg) {
    msg = String(msg || '');
    if (/is not defined/.test(msg)) return 'Tippfehler im Namen oder fehlender import?';
    if (/Cannot read propert(y|ies) of (undefined|null)/.test(msg)) return 'Ein Objekt existiert (noch) nicht – z.B. Name falsch geschrieben oder das Modell ist noch nicht geladen.';
    if (/is not a constructor/.test(msg)) return 'Fehlt "THREE." davor, oder ist der Name falsch geschrieben (Groß-/Kleinschreibung)?';
    if (/is not a function/.test(msg)) return 'Diese Methode gibt es so nicht – Schreibweise in der Doku prüfen.';
    if (/Unexpected token|Unexpected end|missing \)|Invalid or unexpected/.test(msg)) return 'Syntaxfehler: Klammern, Kommas oder Anführungszeichen prüfen.';
    if (/does not provide an export named/.test(msg)) return 'Den Namen gibt es in dieser Datei nicht – Schreibweise und geschweifte Klammern im import prüfen.';
    if (/Failed to resolve module specifier/.test(msg)) return 'Erlaubt sind: "three", "three/addons/…" und "lil-gui".';
    if (/already been declared/.test(msg)) return 'Eine Variable mit diesem Namen gibt es schon – anderen Namen wählen.';
    if (/Assignment to constant/.test(msg)) return 'Mit const angelegte Variablen kann man nicht neu zuweisen – let verwenden.';
    if (/Failed to fetch|NetworkError|404/.test(msg)) return 'Datei nicht gefunden oder keine Internetverbindung.';
    if (/WebGL context|context loss/i.test(msg)) return 'Der Browser hat WebGL für diese Seite blockiert, meist nach einer Überlastung. Tab schließen und neu öffnen, notfalls den Browser neu starten.';
    if (/Shader Error|VALIDATE_STATUS/.test(msg)) return 'Die Grafikkarte kann den Shader nicht bauen – oft zu viele Lichter auf einmal.';
    return '';
  }

  function clearErrors() {
    editor.clearErrors();
  }

  // ---------- Status // ---------- Status & Konsole ---------- console ----------
  function setStatus(s, text) {
    $('#status').dataset.state = s;
    $('#status-text').textContent = text;
  }

  var consoleBody = $('#console-body');
  var ICONS = { log: '›', info: 'i', debug: '·', warn: '!', error: '×' };

  function clearConsole(keepClosed) {
    consoleBody.innerHTML = '';
    var empty = el('div', 'console-empty', 'Ausgaben von console.log() erscheinen hier.');
    consoleBody.appendChild(empty);
    state.errorCount = 0;
    updateBadge();
  }

  function addLog(level, text, line, hint) {
    var empty = consoleBody.querySelector('.console-empty');
    if (empty) empty.remove();
    if (consoleBody.childElementCount > 300) consoleBody.firstChild.remove();

    var row = el('div', 'log ' + (level === 'error' ? 'error' : level === 'warn' ? 'warn' : ''));
    row.appendChild(el('span', 'log-icon', ICONS[level] || '›'));
    var body = el('span', 'log-text', text);
    if (hint) body.appendChild(el('span', 'log-hint', hint));
    row.appendChild(body);
    if (line) {
      var btn = el('button', 'log-line', 'Zeile ' + line);
      btn.title = 'Zur Zeile springen';
      btn.addEventListener('click', function () {
        editor.goToLine(line);
      });
      row.appendChild(btn);
    }
    var atBottom = consoleBody.scrollTop + consoleBody.clientHeight >= consoleBody.scrollHeight - 4;
    consoleBody.appendChild(row);
    if (atBottom) consoleBody.scrollTop = consoleBody.scrollHeight;

    if (level === 'error') {
      state.errorCount++;
      updateBadge();
      if ($('#console').classList.contains('collapsed')) toggleConsole(true);
    }
  }

  function updateBadge() {
    var b = $('#console-count');
    b.hidden = state.errorCount === 0;
    b.textContent = state.errorCount;
  }

  function toggleConsole(force) {
    var c = $('#console');
    var open = typeof force === 'boolean' ? force : c.classList.contains('collapsed');
    c.classList.toggle('collapsed', !open);
    $('#btn-console').setAttribute('aria-expanded', String(open));
  }

  $('#btn-console').addEventListener('click', function () { toggleConsole(); });
  $('#btn-console-clear').addEventListener('click', function () { clearConsole(); });

  // ---------- Examples ----------
  function currentExample() { return findExample(state.exampleId); }

  function isDirty() {
    var ex = currentExample();
    return ex ? editor.getValue() !== ex.code : false;
  }

  function updateTitle() {
    var ex = currentExample();
    $('#doc-title').textContent = ex ? ex.title : 'Eigener Code';
    $('#dirty-dot').hidden = !isDirty();
    $('#btn-reset').disabled = !ex;
    document.title = (ex ? ex.title + ' · ' : '') + 'three.js Sandkasten';
  }

  function openExample(id, opts) {
    if (!editor) return;
    opts = opts || {};
    var ex = findExample(id);
    if (!ex) return;
    if (!opts.force && isDirtyAgainstAll() && !confirm('Deine Änderungen gehen verloren. Trotzdem "' + ex.title + '" öffnen?')) return;
    state.exampleId = id;
    setCode(ex.code);
    editor.scrollToTop();
    updateTitle();
    save();
    setCrashed(false);
    state.autoRunBlocked = false;
    run();
  }

  // Does the user have custom code that would be lost when switching?
  function isDirtyAgainstAll() {
    var code = editor.getValue();
    if (!code.trim()) return false;
    for (var i = 0; i < EXAMPLES.length; i++) if (EXAMPLES[i].code === code) return false;
    return true;
  }

  function renderGallery() {
    var grid = $('#gallery-grid');
    grid.innerHTML = '';
    EXAMPLES.forEach(function (ex, i) {
      var card = el('button', 'card' + (ex.id === state.exampleId ? ' current' : ''));
      card.type = 'button';
      var art = el('div', 'card-art');
      art.style.background = 'linear-gradient(135deg, ' + ex.colors[0] + ', ' + ex.colors[1] + ')';
      art.appendChild(el('span', 'shape'));
      art.appendChild(el('span', 'shape'));
      art.appendChild(el('span', 'num', String(i + 1).padStart(2, '0')));
      card.appendChild(art);
      var body = el('div', 'card-body');
      body.appendChild(el('div', 'card-title', ex.title));
      body.appendChild(el('div', 'card-desc', ex.description));
      var tags = el('div', 'card-tags');
      tags.appendChild(el('span', 'tag level', ex.level));
      ex.tags.forEach(function (t) { tags.appendChild(el('span', 'tag', t)); });
      body.appendChild(tags);
      card.appendChild(body);
      card.addEventListener('click', function () {
        $('#gallery').close();
        openExample(ex.id);
      });
      grid.appendChild(card);
    });
  }

  $('#btn-gallery').addEventListener('click', function () {
    renderGallery();
    $('#gallery').showModal();
  });
  $('#btn-help').addEventListener('click', function () { $('#help').showModal(); });
  document.querySelectorAll('dialog').forEach(function (d) {
    d.addEventListener('click', function (e) {
      if (e.target === d || e.target.closest('[data-close]')) d.close();
    });
  });
  $('#three-version').textContent = THREE_VERSION;

  $('#btn-reset').addEventListener('click', function () {
    var ex = currentExample();
    if (!ex) return;
    if (isDirty() && !confirm('Alle Änderungen an "' + ex.title + '" verwerfen?')) return;
    openExample(ex.id, { force: true });
  });

  // ---------- Saving ----------
  function save(announce) {
    if (!editor) return;
    store({ exampleId: state.exampleId, code: editor.getValue(), autoRun: state.autoRun });
    if (announce) toast('Im Browser gespeichert');
  }
  var saveSoon = debounce(save, 500);
  var runSoon = debounce(function () { if (state.autoRun && !state.autoRunBlocked) run(); }, AUTORUN_DELAY);

  function onEditorChange() {
    updateTitle();
    if (silent) return;
    saveSoon();
    runSoon();
  }

  $('#btn-run').addEventListener('click', function () { runManual(); });
  var chkAuto = $('#chk-auto');
  chkAuto.addEventListener('change', function () {
    state.autoRun = chkAuto.checked;
    save();
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return; // already handled inside the editor
    var mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === 'Enter') { e.preventDefault(); runManual(); }
    if (mod && (e.key === 's' || e.key === 'S')) { e.preventDefault(); save(true); }
  });

  // ---------- Share via link ----------
  function b64urlFromBytes(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function bytesFromB64url(str) {
    str = str.replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var bin = atob(str);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function streamBytes(bytes, transform) {
    var stream = new Blob([bytes]).stream().pipeThrough(transform);
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }

  function encodeCode(code) {
    var bytes = new TextEncoder().encode(code);
    if (typeof CompressionStream === 'function') {
      return streamBytes(bytes, new CompressionStream('deflate-raw')).then(function (z) { return 'z' + b64urlFromBytes(z); });
    }
    return Promise.resolve('b' + b64urlFromBytes(bytes));
  }
  function decodeCode(str) {
    var kind = str[0];
    var bytes = bytesFromB64url(str.slice(1));
    if (kind === 'z') {
      return streamBytes(bytes, new DecompressionStream('deflate-raw')).then(function (b) { return new TextDecoder().decode(b); });
    }
    return Promise.resolve(new TextDecoder().decode(bytes));
  }

  $('#btn-share').addEventListener('click', function () {
    encodeCode(editor.getValue()).then(function (enc) {
      var url = location.href.split('#')[0] + '#code=' + enc;
      var note = state.files.length ? ' (Modelle sind nicht enthalten)' : '';
      if (location.protocol === 'file:') note = ' – funktioniert erst, wenn die Seite online ist';
      copyText(url).then(function () {
        toast('Link kopiert' + note);
      }, function () {
        prompt('Diesen Link kopieren:', url);
      });
    });
  });

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (resolve, reject) {
      var ta = el('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ }
      ta.remove();
      ok ? resolve() : reject();
    });
  }

  // ---------- Download as HTML ----------
  $('#btn-download').addEventListener('click', function () {
    var doc = buildDocument(editor.getValue(), true);
    var blob = new Blob([doc.html], { type: 'text/html' });
    var a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = (state.exampleId || 'meine-szene') + '.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('HTML-Datei gespeichert – läuft per Doppelklick im Browser');
  });

  // ---------- Files (drag & drop) ----------
  function addFileData(name, buffer, rerun) {
    state.files = state.files.filter(function (f) { return f.name !== name; });
    state.files.push({ name: name, buffer: buffer });
    while (state.files.length > MAX_FILES) state.files.shift();
    renderFiles();
    if (rerun) afterFilesAdded(name);
  }

  function afterFilesAdded(name) {
    var code = editor.getValue();
    if (/sandbox\.get(Model|File)/.test(code)) {
      run();
      toast(name + ' geladen');
    } else if (/\.glb$/i.test(name) && findExample('eigenes-modell')) {
      toast(name + ' geladen', 'Im Beispiel anzeigen', function () { openExample('eigenes-modell'); });
    } else {
      toast(name + ' geladen – abrufen mit sandbox.getFile()');
    }
  }

  function renderFiles() {
    var list = $('#files-list');
    list.innerHTML = '';
    state.files.forEach(function (f) {
      var chip = el('span', 'file-chip');
      chip.appendChild(el('span', null, f.name));
      var x = el('button', null, '×');
      x.title = 'Entfernen';
      x.setAttribute('aria-label', f.name + ' entfernen');
      x.addEventListener('click', function () {
        state.files = state.files.filter(function (g) { return g !== f; });
        renderFiles();
      });
      chip.appendChild(x);
      list.appendChild(chip);
    });
  }

  function handleFiles(fileList) {
    var arr = Array.prototype.slice.call(fileList || []);
    if (!arr.length) return;
    Promise.all(arr.map(function (f) {
      return f.arrayBuffer().then(function (buf) { return { name: f.name, buffer: buf }; });
    })).then(function (loaded) {
      loaded.forEach(function (f, i) { addFileData(f.name, f.buffer, false); });
      afterFilesAdded(loaded.map(function (f) { return f.name; }).join(', '));
    });
  }

  var dropLayer = $('#drop-layer');
  var dragDepth = 0;
  function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') !== -1; }
  window.addEventListener('dragenter', function (e) {
    if (!hasFiles(e)) return;
    dragDepth++;
    dropLayer.classList.add('active');
  });
  window.addEventListener('dragleave', function (e) {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropLayer.classList.remove('active');
  });
  window.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', function (e) {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    dropLayer.classList.remove('active');
    handleFiles(e.dataTransfer.files);
  });

  var fileInput = $('#file-input');
  $('#btn-model').addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    handleFiles(fileInput.files);
    fileInput.value = '';
  });

  // ---------- Fullscreen ----------
  $('#btn-fullscreen').addEventListener('click', function () {
    var host = $('#preview-host');
    if (document.fullscreenElement) document.exitFullscreen();
    else if (host.requestFullscreen) host.requestFullscreen();
  });

  // ---------- Splitter ----------
  (function () {
    var splitter = $('#splitter');
    var ws = $('#workspace');
    function setWidth(pct) {
      pct = Math.min(80, Math.max(20, pct));
      document.documentElement.style.setProperty('--editor-width', pct + '%');
      try { localStorage.setItem(STORAGE_KEY + ':split', String(pct)); } catch (e) { /* ignore */ }
    }
    try {
      var saved = parseFloat(localStorage.getItem(STORAGE_KEY + ':split'));
      if (saved) document.documentElement.style.setProperty('--editor-width', saved + '%');
    } catch (e) { /* ignore */ }

    splitter.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      splitter.setPointerCapture(e.pointerId);
      splitter.classList.add('dragging');
      document.body.classList.add('resizing');
    });
    splitter.addEventListener('pointermove', function (e) {
      if (!splitter.classList.contains('dragging')) return;
      var rect = ws.getBoundingClientRect();
      setWidth(((e.clientX - rect.left) / rect.width) * 100);
    });
    function stop() {
      splitter.classList.remove('dragging');
      document.body.classList.remove('resizing');
    }
    splitter.addEventListener('pointerup', stop);
    splitter.addEventListener('pointercancel', stop);
    splitter.addEventListener('keydown', function (e) {
      var cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--editor-width')) || 50;
      if (e.key === 'ArrowLeft') { setWidth(cur - 3); e.preventDefault(); }
      if (e.key === 'ArrowRight') { setWidth(cur + 3); e.preventDefault(); }
    });
  })();

  // ---------- Toasts ----------
  function toast(text, actionLabel, action) {
    var t = el('div', 'toast');
    t.appendChild(el('span', null, text));
    if (actionLabel) {
      var b = el('button', null, actionLabel);
      b.addEventListener('click', function () { action(); dismiss(); });
      t.appendChild(b);
    }
    $('#toasts').appendChild(t);
    var timer = setTimeout(dismiss, actionLabel ? 7000 : 3200);
    function dismiss() {
      clearTimeout(timer);
      t.classList.add('leaving');
      setTimeout(function () { t.remove(); }, 220);
    }
  }

  // ---------- Start ----------
  function start() {
    var saved = load();
    state.autoRun = saved && typeof saved.autoRun === 'boolean' ? saved.autoRun : true;
    chkAuto.checked = state.autoRun;
    clearConsole();

    // ?reset in the URL: ignore the saved draft and start fresh
    if (/[?&]reset\b/.test(location.search)) {
      setCrashed(false);
      history.replaceState(null, '', location.pathname + location.hash);
      openExample(EXAMPLES[0].id, { force: true });
      toast('Zurückgesetzt – gespeicherter Code wurde verworfen');
      return;
    }

    var hash = location.hash;
    if (hash.indexOf('#code=') === 0) {
      decodeCode(hash.slice(6)).then(function (code) {
        state.exampleId = null;
        // Does the code happen to match an example?
        EXAMPLES.forEach(function (ex) { if (ex.code === code) state.exampleId = ex.id; });
        setCode(code);
        history.replaceState(null, '', location.pathname + location.search);
        updateTitle();
        save();
        run();
        toast('Geteilter Code geladen');
      }).catch(function () {
        toast('Der Link ist leider beschädigt');
        openExample(EXAMPLES[0].id, { force: true });
      });
      return;
    }

    if (saved && typeof saved.code === 'string' && saved.code.trim()) {
      state.exampleId = findExample(saved.exampleId) ? saved.exampleId : null;
      setCode(saved.code);
      updateTitle();
      if (wasCrashed()) {
        // Last run overloaded the GPU: don't run it again automatically
        state.autoRunBlocked = true;
        setStatus('error', 'Nicht ausgeführt');
        addLog('warn', 'Der letzte Lauf hat die Grafikkarte überlastet. Der Code wurde deshalb nicht automatisch gestartet.', null,
          'Erst anpassen (z.B. weniger Lichter), dann mit „Ausführen“ starten.');
        toast('Code nach Absturz nicht automatisch gestartet', 'Trotzdem ausführen', runManual);
        return;
      }
      run();
      return;
    }

    openExample(EXAMPLES[0].id, { force: true });
  }

  setStatus('loading', 'Editor lädt …');
  initEditor(function () {
    editor.onChange(onEditorChange);
    start();
  });
})();
