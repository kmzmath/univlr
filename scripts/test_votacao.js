// Confere a cedula da votacao contra o banco e contra os arquivos.
//
//   node scripts/test_votacao.js
//
// O cedula.json desenha a tela, e as migracoes da votacao (0016 a 0018) decidem o que vale: se os dois divergirem,
// a pessoa escolhe um nome e o envio inteiro e recusado.

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
const le = (p) => fs.readFileSync(path.join(raiz, p), "utf8");

const cedula = JSON.parse(le("votacao/cedula.json"));
const sql = ["0016_votacao", "0017_votacao_candidatos", "0018_votacao_melhor_do_ano"].map((m) => le(`supabase/migrations/${m}.sql`)).join("\n");
const categorias = [...cedula.misto, ...cedula.inclusivo];

const naTela = new Set(categorias.flatMap((c) => ["nulo", ...c.itens.map((i) => i.id)].map((o) => `${c.id}|${o}`)));
const noBanco = new Set([...sql.matchAll(/^\s*\('((?:misto|inclusivo)-[a-z]+)',\s*'([^']+)'\)/gm)].map((m) => `${m[1]}|${m[2]}`));
assert.deepStrictEqual([...naTela].filter((x) => !noBanco.has(x)), [], "opcao na tela que o banco recusaria");
assert.deepStrictEqual([...noBanco].filter((x) => !naTela.has(x)), [], "opcao no banco que ninguem ve");
assert.strictEqual(naTela.size, categorias.reduce((n, c) => n + c.itens.length + 1, 0), "candidato repetido");

assert.strictEqual(cedula.misto.length, 10);
assert.strictEqual(cedula.inclusivo.length, 6);
for (const l of ["misto", "inclusivo"]) {
  for (const c of cedula[l]) assert.ok(c.id.startsWith(`${l}-`), `${c.id} sem o prefixo da lista`);
}

// Quem concorre em alguma categoria concorre tambem a melhor do ano.
for (const l of ["misto", "inclusivo"]) {
  const melhor = new Set(cedula[l].find((c) => c.id === `${l}-melhor`).itens.map((i) => i.id));
  for (const c of cedula[l].filter((c) => !/-(equipe|org)$/.test(c.id))) {
    assert.deepStrictEqual(c.itens.filter((i) => !melhor.has(i.id)).map((i) => i.nome), [], `${c.id}: fora de ${l}-melhor`);
  }
}

for (const c of categorias) {
  for (const i of c.itens) {
    const img = i.foto || i.logo;
    if (img) assert.ok(fs.existsSync(path.join(raiz, img)), `${c.id}: falta ${img}`);
    // A cedula nao pode entregar posicao, nota nem idade de ninguem.
    assert.deepStrictEqual(Object.keys(i).filter((k) => !["id", "nome", "sub", "foto", "logo", "estilo"].includes(k)), [], `${c.id}/${i.id} com campo a mais`);
  }
}

// Vencedores entram em 24/12: todos da cedula, e em todas as categorias.
if (cedula.vencedores) {
  for (const c of categorias) {
    const v = cedula.vencedores[c.id];
    assert.ok(Array.isArray(v) && v.length, `${c.id} sem vencedor`);
    for (const id of v) assert.ok(c.itens.some((i) => i.id === id), `${c.id}: vencedor ${id} nao esta na cedula`);
  }
}

console.log(`ok: ${categorias.length} categorias, ${naTela.size} opcoes iguais na tela e no banco`);
