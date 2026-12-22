import { repositorioDeTeste } from '../../testes/repositorio';
import {
  CHAVE_CHEGADA,
  CHAVE_ENTRADA,
  chegadaJaVista,
  chegadaPossivel,
  lembrarDaChegada,
} from './regras';

const DIA = 24 * 60 * 60_000;
const HOJE = '2026-09-23';

/** Um aparelho que nunca viu a Chegada (o `setup.ts` semeia as duas chaves como vistas). */
function aparelhoNovo() {
  localStorage.removeItem(CHAVE_CHEGADA);
  localStorage.removeItem(CHAVE_ENTRADA);
}

describe('Chegada › o que o aparelho lembra', () => {
  it('o setup dos testes semeia a chave da Chegada, a mesma das regras', () => {
    expect(chegadaJaVista()).toBe(true);
  });

  it('a Chegada, ao ser vista, grava também o Dia da Entrada', () => {
    aparelhoNovo();
    expect(chegadaJaVista()).toBe(false);
    lembrarDaChegada(HOJE);
    expect(chegadaJaVista()).toBe(true);
    expect(localStorage.getItem(CHAVE_ENTRADA)).toBe(`{"dia":"${HOJE}"}`);
  });
});

describe('Chegada › pode abrir (o que a Abertura quer saber antes)', () => {
  it('num aparelho que nasceu hoje e não viu a Chegada, pode', async () => {
    aparelhoNovo();
    const { repo } = await repositorioDeTeste();
    expect(await chegadaPossivel(repo)).toBe(true);
  });

  it('com a Chegada já vista, não', async () => {
    const { repo } = await repositorioDeTeste();
    expect(chegadaJaVista()).toBe(true);
    expect(await chegadaPossivel(repo)).toBe(false);
  });

  it('num aparelho de outro Dia, não: a Chegada é só do primeiro Dia dele', async () => {
    aparelhoNovo();
    const { repo, relogio } = await repositorioDeTeste();
    relogio.avancar(DIA);
    expect(await chegadaPossivel(repo)).toBe(false);
  });
});
