// Re-export soil interpretation helpers from data/kb.ts
// Using a separate file to avoid Metro bundler resolving '../data/kb'
// to the data/kb/ directory instead of data/kb.ts
export {
  classifyUSDATexture,
  SOIL_TEXTURE_INTERPRETATION,
  SOIL_PH_INTERPRETATION,
  ORGANIC_CARBON_GKG_INTERPRETATION,
  CLAY_PERCENT_INTERPRETATION,
} from './kb';
