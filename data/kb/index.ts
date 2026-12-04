/**
 * VINEO Knowledge Base — main export barrel
 *
 * NOTE: R1-R6 files define their own types independently.
 * Import specific modules directly to avoid name collisions.
 * This barrel only re-exports the A1 infrastructure modules.
 */

// A1 — Source registry & confidence system
export * from './sourceRegistry';
export * from './confidence';

// R1-R6 data files — import directly from their paths:
// import { DISEASE_MODELS }       from 'data/kb/diseaseModels'
// import { WEATHER_INDICATORS }   from 'data/kb/weatherIndicators'
// import { VISUAL_DIAGNOSIS }     from 'data/kb/visualDiagnosisMatrix'
// import { CONFOUNDERS }          from 'data/kb/confounders'
// import { CORE_VARIETIES_R4 }    from 'data/kb/varieties/core'
// import { PL_COUNTRY_PACK }      from 'data/kb/countries/pl'
// import { PT_COUNTRY_PACK }      from 'data/kb/countries/pt'
