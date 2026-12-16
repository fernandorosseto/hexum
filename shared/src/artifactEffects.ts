// ============================================================
//  artifactEffects.ts
//  O que os artefatos equipados somam a uma unidade.
//
//  Ponto de leitura ÚNICO: motor, helper de UI e busca da IA chamam daqui.
//  Antes cada um perguntava `equippedArtifacts.includes('art_…')` por conta
//  própria — 17 vezes, em 4 arquivos —, e manter os dois lados iguais era
//  responsabilidade de quem lembrasse.
// ============================================================
import type { ArtifactFlags, ArtifactModifiers, Unit } from './types';
import { findCard } from './cardPool';

type Eixo = keyof ArtifactModifiers;

/** Todos os eixos zerados: quem lê não precisa tratar `undefined`. */
const ZERO: Required<ArtifactModifiers> = {
  attackRange: 0, moveRange: 0, healRange: 0,
  healPower: 0, splashRadius: 0, fearRadius: 0, trueDamage: 0
};

/**
 * Soma dos modificadores dos artefatos equipados, já filtrados pela classe.
 *
 * Soma em vez de "o maior": dois artefatos de +1 de alcance dão +2, que é como
 * `attack()` já se comportava com Arco e Anel juntos.
 */
export function artifactMods(unit: Unit): Required<ArtifactModifiers> {
  const total = { ...ZERO };

  for (const id of unit.equippedArtifacts ?? []) {
    for (const passivo of findCard(id)?.passives ?? []) {
      if (passivo.classes && !passivo.classes.includes(unit.unitClass)) continue;
      for (const eixo of Object.keys(passivo.mods ?? {}) as Eixo[]) {
        total[eixo] += passivo.mods?.[eixo] ?? 0;
      }
    }
  }
  return total;
}

/** Se algum artefato equipado liga esta bandeira para esta unidade. */
export function artifactHas(unit: Unit, flag: keyof ArtifactFlags): boolean {
  for (const id of unit.equippedArtifacts ?? []) {
    for (const passivo of findCard(id)?.passives ?? []) {
      if (passivo.classes && !passivo.classes.includes(unit.unitClass)) continue;
      if (passivo.flags?.[flag]) return true;
    }
  }
  return false;
}
