import { describe, expect, it } from 'vitest';
import { archivarNota, desarchivarNota } from './archivar-nota';
import { capturar } from './capturar';
import { contarInbox, listarInbox } from './consultas';
import { deshacerEliminacion, eliminarNota } from './eliminar-nota';
import { dependenciasDePrueba } from './pruebas';

const ID = '0194f3c2-7b1e-7c3a-9f52-3d8e6a1b4c70';

describe('capturar', () => {
  it('guarda en el inbox, de la más nueva a la más antigua', async () => {
    const { deps } = dependenciasDePrueba();
    await capturar(deps, { texto: 'Primera', capturadaEn: new Date('2026-12-23T10:00:00Z') });
    await capturar(deps, { texto: 'Segunda', capturadaEn: new Date('2026-12-23T11:00:00Z') });
    const inbox = await listarInbox(deps);
    expect(inbox.map((n) => n.textoBusqueda)).toEqual(['segunda', 'primera']);
    expect(await contarInbox(deps)).toBe(2);
  });

  it('reenviar el mismo id devuelve la captura existente sin duplicarla ni modificarla', async () => {
    const { deps, notas } = dependenciasDePrueba();
    const primera = await capturar(deps, { id: ID, texto: 'Idea' });
    const repetida = await capturar(deps, { id: ID, texto: 'Otro texto' });
    expect(primera).toMatchObject({ ok: true, valor: { creada: true } });
    expect(repetida).toMatchObject({
      ok: true,
      valor: { creada: false, nota: { textoBusqueda: 'idea' } },
    });
    expect(notas.notas.size).toBe(1);
  });

  it('sin id, genera uno', async () => {
    const { deps } = dependenciasDePrueba();
    const r = await capturar(deps, { texto: 'Idea' });
    expect(r.ok && r.valor.nota.id).toMatch(/^0{8}-/);
  });
});

describe('archivar y eliminar desde el inbox', () => {
  it('archivar la saca del inbox y deshacer la devuelve', async () => {
    const { deps } = dependenciasDePrueba();
    await capturar(deps, { id: ID, texto: 'Idea' });
    expect(await archivarNota(deps, ID)).toMatchObject({ ok: true, valor: { cantidad: 1 } });
    expect(await contarInbox(deps)).toBe(0);
    expect(await desarchivarNota(deps, ID)).toMatchObject({ ok: true });
    expect(await contarInbox(deps)).toBe(1);
  });

  it('eliminar la envía a la papelera y deshacer la recupera', async () => {
    const { deps } = dependenciasDePrueba();
    await capturar(deps, { id: ID, texto: 'Idea' });
    const r = await eliminarNota(deps, ID);
    expect(await contarInbox(deps)).toBe(0);
    if (!r.ok) throw new Error('no se eliminó');
    expect(await deshacerEliminacion(deps, r.valor.eliminacionId)).toMatchObject({ ok: true });
    expect(await contarInbox(deps)).toBe(1);
    expect(await deshacerEliminacion(deps, r.valor.eliminacionId)).toMatchObject({
      ok: false,
      error: { codigo: 'nada_que_restaurar' },
    });
  });

  it('una nota que no existe da un error esperado, no una excepción', async () => {
    const { deps } = dependenciasDePrueba();
    expect(await archivarNota(deps, ID)).toMatchObject({
      ok: false,
      error: { codigo: 'nota_no_encontrada' },
    });
  });
});
