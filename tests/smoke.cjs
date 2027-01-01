const vscode = require('vscode');
const assert = require('node:assert/strict');

exports.run = async () => {
  const example = await vscode.workspace.openTextDocument(
    vscode.Uri.file(require('node:path').resolve(__dirname,'../Example.lean')));
  await vscode.window.showTextDocument(example);
  await vscode.commands.executeCommand('leanMathView.open');
  assert.ok(vscode.extensions.getExtension('jipsen.lean-math-view').isActive);
  for(let i=0;i<50 && vscode.window.tabGroups.all.length<2;i++) await new Promise(resolve=>setTimeout(resolve,100));
  assert.ok(vscode.window.tabGroups.all.flatMap(group=>group.tabs)
    .some(tab=>tab.input instanceof vscode.TabInputWebview));
  await vscode.commands.executeCommand('workbench.action.closeAllEditors');
};
