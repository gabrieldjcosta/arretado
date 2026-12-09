// O que o aparelho lembra da Chegada (D-D9): só o Dia, sem esquema, sem rede, sem dado de estudo, no localStorage,
// como a escrita do nome. Quem abre a Chegada grava, na hora em que a folha de fato aparece.
import { dataCivil } from '../../core/datas';
import type { Repositorio } from '../../core/persistencia';
import { hoje } from '../../dominios/recall/servico';
import { gravarJson, lerJson } from '../plano/armazenamento';

export const CHAVE_CHEGADA = 'arretado:chegada:v1';
export const CHAVE_ENTRADA = 'arretado:entrada-do-dia:v1';

export function chegadaJaVista(): boolean {
  return lerJson(CHAVE_CHEGADA) !== null;
}

export function lembrarDaEntrada(dia: string): void {
  gravarJson(CHAVE_ENTRADA, { dia });
}

/** A Chegada é uma vez por aparelho, e a Entrada não abre no mesmo Dia dela. */
export function lembrarDaChegada(dia: string): void {
  gravarJson(CHAVE_CHEGADA, { vista: true });
  lembrarDaEntrada(dia);
}

/** Este Aparelho nasceu hoje: a primeira abertura dele, e não uma volta a um aparelho de sempre. */
async function aparelhoNasceuHoje(repo: Repositorio, dia: string): Promise<boolean> {
  const aparelho = await repo.colecao('aparelhos').obter(repo.ctx.aparelhoId);
  return aparelho !== undefined && dataCivil(new Date(aparelho.criadoEm)) === dia;
}

/**
 * A Chegada pode abrir nesta abertura: o aparelho nasceu hoje e ainda não a viu. Serve à Abertura para saber, antes de a
 * Chegada decidir, se a luz da primeira vez pode ir ao Zé dela.
 */
export async function chegadaPossivel(repo: Repositorio): Promise<boolean> {
  return !chegadaJaVista() && (await aparelhoNasceuHoje(repo, hoje(repo)));
}
