import { describe, it, expect } from "vitest";
import { matchAnswer, stripNotes, hintMask } from "./answer-match";
import { PACK_DECKS } from "./pack-decks";

describe("matchAnswer", () => {
  it("aceita a frase do Pack Cinema sem o nome do filme", () => {
    const back = "Eu voltarei. (O Exterminador do Futuro)";
    expect(matchAnswer("Eu voltarei", back).correct).toBe(true);
    expect(matchAnswer("eu voltarei.", back).correct).toBe(true);
    // quem digita o filme junto também acerta
    expect(matchAnswer("Eu voltarei. (O Exterminador do Futuro)", back).correct).toBe(true);
    // a resposta certa mostrada continua com o nome do filme
    expect(matchAnswer("Eu voltarei", back).bestExpected).toBe(back);
  });

  it("continua errando o que está errado", () => {
    expect(matchAnswer("Eu vou embora", "Eu voltarei. (O Exterminador do Futuro)").correct).toBe(false);
    expect(matchAnswer("Star Wars", "Que a Força esteja com você. (Star Wars)").correct).toBe(false);
  });

  it("frase com 'ou' vale inteira", () => {
    expect(matchAnswer("Janela ou corredor?", "Janela ou corredor?").correct).toBe(true);
  });

  it("'/' dentro dos parênteses não corta a resposta", () => {
    expect(matchAnswer("Maratonar", "Maratonar (séries/filmes)").correct).toBe(true);
  });

  it("alternativas continuam funcionando", () => {
    expect(matchAnswer("Fechado", "Fechado / combinado").correct).toBe(true);
    expect(matchAnswer("combinado", "Fechado / combinado").correct).toBe(true);
    expect(matchAnswer("é sério", "Sem mentira / é sério").correct).toBe(true);
  });

  it("todas as cartas dos packs da loja: verso inteiro e verso sem parênteses acertam", () => {
    const fails = [];
    for (const [theme, def] of Object.entries(PACK_DECKS)) {
      for (const [front, back] of def.cards) {
        if (!matchAnswer(back, back).correct) fails.push(`${theme}: ${front} (inteiro)`);
        if (!matchAnswer(stripNotes(back), back).correct) fails.push(`${theme}: ${front} (sem parênteses)`);
      }
    }
    expect(fails).toEqual([]);
  });

  it("Dica Arcana: primeira letra de cada palavra", () => {
    expect(hintMask("Eu voltarei. (O Exterminador do Futuro)")).toBe("E_ v_______.");
    expect(hintMask("Fechado / combinado")).toBe("F______");
    expect(hintMask("Não há lugar como o nosso lar.")).toBe("N__ h_ l____ c___ o n____ l__.");
  });
});
