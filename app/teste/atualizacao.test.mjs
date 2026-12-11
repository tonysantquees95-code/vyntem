import test from "node:test";
import assert from "node:assert/strict";
import { versaoValida } from "../src/atualizacao.ts";

const SHA = "a".repeat(64);
const base = { numero: 42, tag: "1.42", notas: "", tamanho: 1000, sha256: SHA };

test("atualização: aceita repo/asset novos e antigos na transição", () => {
  for (const url of [
    "https://github.com/tonysantquees95-code/vyntenial/releases/download/1.42/Vyntenial.apk",
    "https://github.com/tonysantquees95-code/Vyntem/releases/download/1.42/Vyntem.apk",
    "https://github.com/tonysantquees95-code/vyntenial/releases/download/1.42/VyntemSetup.exe",
    "https://github.com/tonysantquees95-code/Vyntem/releases/download/1.42/VyntenialSetup.exe",
  ]) assert.ok(versaoValida({ ...base, url }), url);
});

test("atualização: recusa outro repo, outro asset, http e SHA ausente/inválido", () => {
  for (const url of [
    "https://github.com/outra-pessoa/vyntenial/releases/download/1.42/Vyntem.apk",
    "https://github.com/tonysantquees95-code/outro-repo/releases/download/1.42/Vyntem.apk",
    "https://github.com/tonysantquees95-code/vyntenial/releases/download/1.42/Outro.apk",
    "http://github.com/tonysantquees95-code/vyntenial/releases/download/1.42/Vyntem.apk",
    "https://github.com/tonysantquees95-code/vyntenial/releases/download/1.42/Vyntem.apk?x=1",
  ]) assert.equal(versaoValida({ ...base, url }), null, url);
  const url = "https://github.com/tonysantquees95-code/vyntenial/releases/download/1.42/Vyntem.apk";
  assert.equal(versaoValida({ ...base, url, sha256: "" }), null);
  assert.equal(versaoValida({ ...base, url, sha256: "abc" }), null);
  assert.equal(versaoValida({ ...base, url, tamanho: 600 * 1024 * 1024 }), null);
});
