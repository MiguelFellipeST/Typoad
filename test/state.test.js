const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/state');
const artes = require('../src/artes');

const sprites = `${__dirname}/../media/sprites`;

function digitar(s, quantidade) {
  for (let i = 0; i < quantidade; i++) S.type(s, i % 2 ? 'a' : 'b');
}

test('evolucao', () => {
  const s = S.fresh();
  digitar(s, 499);
  assert.equal(S.stage(s.typed), 0);
  digitar(s, 1);
  assert.equal(S.stage(s.typed), 1);
  digitar(s, 500);
  assert.equal(S.stage(s.typed), 2);
});

test('segurar tecla', () => {
  const s = S.fresh();
  for (let i = 0; i < 100; i++) S.type(s, 'k');
  assert.equal(s.typed, 6);
});

test('colar texto', () => {
  const texto = 'a'.repeat(1000);
  const s = S.fresh();
  S.type(s, texto);
  assert.equal(s.typed, 5);
  S.type(s, texto, true);
  assert.equal(s.typed, 505);
});

test('ganhar mosca', () => {
  const s = S.fresh();
  const antes = s.flies;
  digitar(s, 60);
  assert.equal(s.flies, antes + 1);
});

test('dar mosca', () => {
  const s = S.fresh();
  assert.equal(S.feed(s), 'eggFeed');
  s.typed = 1000;
  s.food = 50;
  assert.equal(S.feed(s), 'feed');
  assert.equal(s.food, 65);
  s.flies = 0;
  assert.equal(S.feed(s), 'noFlies');
});

test('carregar save', () => {
  const s = S.load({name: 'Bolota', typed: 300, lastSeen: 0}, 0);
  assert.equal(s.name, 'Bolota');
  assert.equal(s.typed, 300);
});

test('sprites', () => {
  for (const cor of ['brown', ...artes.cores(sprites)]) {
    const {erros, faltando} = artes.carregar(sprites, cor);
    assert.equal(erros.length + faltando.length, 0, cor);
  }
});
