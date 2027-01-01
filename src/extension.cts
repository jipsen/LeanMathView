import * as vs from "vscode";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import katex = require("katex");

export async function activate(context: vs.ExtensionContext) {
  const { renderRows } = await import("./core.js");
  const { window, workspace } = vs;
  let panel: vs.WebviewPanel | undefined;
  let editor: vs.TextEditor | undefined;
  let timer: NodeJS.Timeout | undefined;
  const lean = (e?: vs.TextEditor) => e?.document.uri.path.endsWith(".lean") || e?.document.languageId === "lean4";
  const send = (data: object) => panel?.webview.postMessage(data);

  function refresh() {
    clearTimeout(timer);
    if (!editor || !panel) return;
    const doc = editor.document;
    const cfg = workspace.getConfiguration("leanMathView", doc.uri);
    const rows = renderRows(doc.getText(), tex => katex.renderToString(tex, {trust:false}), {
      logic: cfg.get("logic","mixed"), keywords: cfg.get("keywords","math"),
      prose: cfg.get("prose",false), qed: cfg.get("qed",false)
    });
    panel.title = "Math · " + doc.uri.path.split("/").pop();
    send({rows, uri:doc.uri.toString(), version:doc.version, line:editor.selection.active.line});
  }

  function open() {
    const active = window.activeTextEditor;
    if (!active || !lean(active)) return window.showInformationMessage("Open a Lean file first.");
    editor = active;
    if (panel) {
      panel.reveal(undefined,true);
      refresh();
      return;
    }
    const folder = vs.Uri.joinPath(context.extensionUri,"node_modules","katex","dist");
    panel = window.createWebviewPanel("leanMathView","Mathematical preview",
      {viewColumn:vs.ViewColumn.Beside,preserveFocus:true},
      {enableScripts:true,localResourceRoots:[folder]});
    const web = panel.webview;
    const listeners:vs.Disposable[] = [];
    panel.onDidDispose(()=>{
      clearTimeout(timer);
      listeners.forEach(x=>x.dispose());
      panel=undefined;
      editor=undefined;
    });
    listeners.push(web.onDidReceiveMessage(msg=>{
      if (msg?.ready) return refresh();
      if (!editor || msg?.uri!==editor.document.uri.toString() ||
          msg.version!==editor.document.version || !Number.isInteger(msg.line) ||
          msg.line<0 || msg.line>=editor.document.lineCount) return;
      const pos=editor.document.lineAt(msg.line).range.start;
      editor.selection=new vs.Selection(pos,pos);
      editor.revealRange(editor.selection,vs.TextEditorRevealType.InCenterIfOutsideViewport);
      void window.showTextDocument(editor.document,editor.viewColumn);
    }));
    const nonce=randomBytes(16).toString("hex");
    web.html=readFileSync(vs.Uri.joinPath(context.extensionUri,"preview.htm").fsPath,"utf8")
      .replaceAll("{{nonce}}",nonce).replaceAll("{{source}}",web.cspSource)
      .replace("{{css}}",web.asWebviewUri(vs.Uri.joinPath(folder,"katex.min.css")).toString());
  }

  context.subscriptions.push(
    vs.commands.registerCommand("leanMathView.open",open),
    window.onDidChangeActiveTextEditor(e=>{
      if(panel && e && lean(e)){editor=e;refresh();}
    }),
    workspace.onDidChangeTextDocument(e=>{
      if(editor && e.document===editor.document){
        clearTimeout(timer);
        timer=setTimeout(refresh,150);
      }
    }),
    workspace.onDidChangeConfiguration(e=>{if(e.affectsConfiguration("leanMathView"))refresh();}),
    window.onDidChangeTextEditorSelection(e=>{
      if(e.textEditor===editor)send({line:e.textEditor.selection.active.line});
    }),
    window.onDidChangeTextEditorVisibleRanges(e=>{
      if(e.textEditor===editor && e.visibleRanges.length)send({top:e.visibleRanges[0].start.line});
    }),
    {dispose:()=>panel?.dispose()}
  );
}
