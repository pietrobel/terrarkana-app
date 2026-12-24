import { PlaceSheet } from '../../types.ts';
import { SANCTUARIUM_NUMERORUM_SHEET } from './sanctuarium_numerorum.ts';
import { BOSCO_PIETRE_INCISE_SHEET } from './bosco_pietre_incise.ts';
import { PONTE_MULTIPLI_SHEET } from './ponte_multipli.ts';
import { AGORA_RAPPORTI_SHEET } from './agora_rapporti.ts';
import { MOLO_BILANCE_SHEET } from './molo_bilance.ts';
import { TERRAZZA_PITAGORA_SHEET } from './terrazza_pitagora.ts';
import { OSSERVATORIO_TRAMA_SHEET } from './osservatorio_trama.ts';
import { SCOGLIERA_SEGNALI_SHEET } from './scogliera_segnali.ts';
import { FARO_COORDINATE_SHEET } from './faro_coordinate.ts';
import { PORTO_CHORA_SHEET } from './porto_chora.ts';
import { BOSCO_PIETRA_CHORA_SHEET } from './bosco_pietra_chora.ts';
import { GIARDINO_SANTUARI_CHORA_SHEET } from './giardino_santuari_chora.ts';
import { SCOGLIERA_CHORA_SHEET } from './scogliera_chora.ts';
import { SANTUARIO_SEQUENZE_SHEET } from './santuario_sequenze.ts';
import { SANTUARIO_MATRICI_SHEET } from './santuario_matrici.ts';
import { SANTUARIO_EQUAZIONI_SHEET } from './santuario_equazioni.ts';
import { SANTUARIO_BILANCIA_SHEET } from './santuario_bilancia.ts';
import { SANTUARIO_QUADRATI_SHEET } from './santuario_quadrati.ts';
import { SANTUARIO_FIAMMIFERI_SHEET } from './santuario_fiammiferi.ts';
import { SANTUARIO_CODICE_SHEET } from './santuario_codice.ts';
import { SANTUARIO_SUDOKU_SHEET } from './santuario_sudoku.ts';
import { SANTUARIO_PIXELARIUM_SHEET } from './santuario_pixelarium.ts';
import { SANTUARIO_TANGRAM_SHEET } from './santuario_tangram.ts';
import { SANTUARIO_CINQUE_CASE_SHEET } from './santuario_cinque_case.ts';
import { SANTUARIO_LABIRINTO_SHEET } from './santuario_labirinto.ts';
import { MOLO_PORTO_LANTERNA_SHEET } from './molo_porto_lanterna.ts';
import { MAGAZZINO_FARO_SHEET } from './magazzino_faro.ts';
import { GALLERIA_SCOGLIERA_SHEET } from './galleria_scogliera.ts';
import { LANTERNA_FARO_SHEET } from './lanterna_faro.ts';
import { BANCHINA_PESCATORI_SHEET } from './banchina_pescatori.ts';
import { SCOGLIERA_GABBIANI_SHEET } from './scogliera_gabbiani.ts';

export const PLACE_SHEETS: PlaceSheet[] = [
  SANCTUARIUM_NUMERORUM_SHEET,
  BOSCO_PIETRE_INCISE_SHEET,
  PONTE_MULTIPLI_SHEET,
  AGORA_RAPPORTI_SHEET,
  MOLO_BILANCE_SHEET,
  TERRAZZA_PITAGORA_SHEET,
  OSSERVATORIO_TRAMA_SHEET,
  SCOGLIERA_SEGNALI_SHEET,
  FARO_COORDINATE_SHEET,
  PORTO_CHORA_SHEET,
  BOSCO_PIETRA_CHORA_SHEET,
  GIARDINO_SANTUARI_CHORA_SHEET,
  SCOGLIERA_CHORA_SHEET,
  SANTUARIO_SEQUENZE_SHEET,
  SANTUARIO_MATRICI_SHEET,
  SANTUARIO_EQUAZIONI_SHEET,
  SANTUARIO_BILANCIA_SHEET,
  SANTUARIO_QUADRATI_SHEET,
  SANTUARIO_FIAMMIFERI_SHEET,
  SANTUARIO_CODICE_SHEET,
  SANTUARIO_SUDOKU_SHEET,
  SANTUARIO_PIXELARIUM_SHEET,
  SANTUARIO_TANGRAM_SHEET,
  SANTUARIO_CINQUE_CASE_SHEET,
  SANTUARIO_LABIRINTO_SHEET,
  MOLO_PORTO_LANTERNA_SHEET,
  MAGAZZINO_FARO_SHEET,
  GALLERIA_SCOGLIERA_SHEET,
  LANTERNA_FARO_SHEET,
  BANCHINA_PESCATORI_SHEET,
  SCOGLIERA_GABBIANI_SHEET,
];

export const PLACE_SHEET_BY_ID: Record<string, PlaceSheet> = Object.fromEntries(
  PLACE_SHEETS.map((sheet) => [sheet.id, sheet])
);

export function getPlaceSheet(placeId: string): PlaceSheet {
  return PLACE_SHEET_BY_ID[placeId] ?? SANCTUARIUM_NUMERORUM_SHEET;
}
