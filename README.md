# Vineo

[![TypeScript checks](https://github.com/Teleyyy/vineo-vineyard-assistant/actions/workflows/checks.yml/badge.svg)](https://github.com/Teleyyy/vineo-vineyard-assistant/actions/workflows/checks.yml)

An Expo / React Native app for people who look after a small vineyard. It
assesses vine problems from photos, turns local weather into disease-pressure
indicators, and keeps a spray calendar and a task log.

Built for two growing regions with quite different problems: Poland (cold
winters, short season, downy and powdery mildew pressure in wet summers) and
Portugal (heat, drought stress, a longer season).

## What it does

| Screen | Purpose |
| --- | --- |
| `scan` | Camera or library photos, up to four per assessment, returned as a ranked set of candidate problems with a confidence level |
| `ask` | Free-text questions answered against the local knowledge base and the current conditions |
| `alerts` | Disease-pressure warnings derived from the weather series |
| `actions` | Suggested work for the current conditions and phenological stage |
| `spray-calendar` | Treatment planning with intervals |
| `log` | What was actually done, which feeds later suggestions |

## How it is put together

```
app/                 expo-router screens (tabs, onboarding, location picker)
components/          shared UI
services/            domain logic and API callers
  scanAI.ts            photo assessment
  askAI.ts             question answering
  weather.ts           OpenWeatherMap client
  soildata.ts          soil inputs, including user-entered measurements
  harvestEstimator.ts  harvest timing
  weeklyTasks.ts       task generation
src/services/ai/     prompt builders, kept separate from the callers
data/kb/             the knowledge base (see below)
hooks/               state and persistence
```

The split between `services/` and `src/services/ai/` is deliberate: the prompt
builders are pure functions over the knowledge base and the current conditions,
so what gets asked of the model is reviewable and testable without issuing a
single API call.

## The knowledge base

`data/kb/` is the part that decides whether the app is useful or merely
plausible:

- `diseaseModels.ts` — conditions under which each problem actually develops
- `visualDiagnosisMatrix.ts` — what is visible on leaf, shoot, cluster and trunk
- `weatherIndicators.ts` — weather series to pressure indicators
- `confounders.ts` — what else produces the same symptom, which is what keeps a
  photo assessment honest
- `confidence.ts` — how certainty is assigned and when the app should decline
  to answer
- `countries/pl.ts`, `countries/pt.ts` — region-specific rules
- `varieties/core.ts` — variety susceptibility

### What this repository ships

Every type, interface and function is here in full — the types are the design,
and they describe the complete base. The **data** is cut down to the first two
entries per collection, 76 of 1384, so the shape is legible in situ without
publishing the corpus. Collections are truncated with a comment saying how many
entries the full base holds.

Two things are left out entirely:

- **Country packs** (`data/kb/countries/pl.ts`, `pt.ts`) — region-specific
  rules. `types.ts` stays, so the schema is still visible. Nothing in the app
  imported them.
- **Reference images** (`assets/disease-refs/`) — 250 thumbnails used by
  `scanAI.ts` as visual references for the model, three per scan at
  `detail: "low"`. They came from three datasets under different terms
  (PlantVillage on Hugging Face under CC-BY, INRAE field photos, the Mendeley
  NGLD set) and it is no longer possible to say which file came from which, so
  they cannot be redistributed under this licence. The selection logic is
  intact and takes the "no references" path; `scanAI.ts` documents how to
  register your own. The Hugging Face set
  (`adamkatchee/grape-leaf-disease-augmented-dataset`) is a reasonable starting
  point if you want to rebuild it.

So: it compiles and starts, and screens backed by truncated collections will
show short or empty lists. That is expected, not a bug.

## Local development

Requirements: Node.js 20+ and npm. The weather and AI integrations require
your own provider keys. Use those integrations only in a private local
development session.

    npm ci
    cp .env.example .env
    npx expo start --localhost

Fill in the empty values in your local file as needed. For a compile-only
check, run:

    npx tsc --noEmit

## Provider keys and distributed builds

A variable with the Expo client prefix is readable in the JavaScript bundle.
Its visibility setting in EAS does not change that. Keep your local dotenv
files private. A build distributed to other users needs a backend that holds
the provider keys and calls those services on behalf of the app.

See the [Expo environment variable documentation](https://docs.expo.dev/guides/environment-variables/).

## Limits worth knowing before you trust it

- A photo assessment is a ranked set of hypotheses, not a diagnosis. The
  `confounders` table exists because several very different problems look
  alike on a leaf, and the app is built to say so rather than to pick one
  confidently.
- Disease-pressure indicators are derived from a weather API, not from
  measurements in your own rows. Treat them as a prompt to go and look.
- Plant protection products, doses and pre-harvest intervals are regulated and
  differ by country and by year. Nothing here replaces the current label or
  local advice.

This is a personal project, not a certified agronomic tool.

## Licence

MIT, see `LICENSE`.
