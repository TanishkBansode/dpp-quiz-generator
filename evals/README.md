# AI Evaluation Benchmark (`evals/`)

Run offline before changing `GEMINI_MODEL`, `GEMINI_EXTRACT_MODEL`, `GEMINI_SOLVE_MODEL`, or any prompt version in `lib/prompts.ts`.

## Expanding the Benchmark
`dpp-benchmark.json` starts with 11 manually verified seed items covering Physics, Math, Chemistry (`\ce{...}`), Biology, missing diagrams, answer-key conflicts, and ambiguity. Before locking production defaults, expand it to ~35–40 verified items drawn from your real JEE/NEET DPPs.

## Running
```bash
GEMINI_API_KEY="your_key" npx tsx scripts/eval-ai.ts --model=gemini-3-flash-preview
GEMINI_API_KEY="your_key" npx tsx scripts/eval-ai.ts --model=gemini-3.8-flash
GEMINI_API_KEY="your_key" npx tsx scripts/eval-ai.ts --model=gemini-3.6-flash
GEMINI_API_KEY="your_key" npx tsx scripts/eval-ai.ts --model=gemini-3.5-flash-lite
```

## Regression Gate
Do not switch production defaults if:
- Answer / conflict accuracy drops > 2% below the accepted baseline.
- KaTeX + `mhchem` parse rate drops below 100%.
- Missing-diagram or ambiguous questions start hallucinating fabricated numbers.
