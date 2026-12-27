# Contributing to SimuCity

Welcome! SimuCity is an open research and engineering project exploring how urban street networks respond to traffic interventions. Students, researchers, developers, designers, translators and transport specialists are welcome. You do not need previous SUMO or reinforcement learning experience to contribute.

## Find something to work on

- Browse [starter tasks](https://github.com/ohi07/SimuCity/issues?q=is%3Aissue+is%3Aopen) or the [roadmap](ROADMAP.md).
- Report a bug or propose a feature through [Issues](https://github.com/ohi07/SimuCity/issues/new/choose).
- For larger changes, share a short design and evaluation plan in an issue before implementing it. Small fixes can go straight to a pull request.
- Non-code contributions are welcome: documentation, accessibility feedback, translations, openly licensed datasets and reproducible traffic experiments.

## Get running

Fork the repository and clone your fork. From its root, with Python 3.12 and Node.js 22.12+ or 24:

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[test]"
npm --prefix web ci
npm --prefix web run build
python -m simucity.server
```

Open http://127.0.0.1:8000. On Windows, WSL2 Ubuntu is the recommended environment. For just the street lab, no Python installation is necessary:

```bash
npm --prefix web ci
npm --prefix web run build:public
python -m http.server 8080 --bind 127.0.0.1 --directory web/dist-public
```

Visit http://127.0.0.1:8080. This server is a local development server. It does not implement the hosted map proxy.

## Project structure

| Directory | Responsibility |
| --- | --- |
| simucity/ | SUMO network, simulation engine, traffic controllers, RL and local API |
| web/src/ | React dashboard, scenario explorer, street lab and routing |
| web/api/ | Bounded map-provider requests for Vercel |
| tests/ | Python simulation and API tests |
| experiments/ | Recorded benchmark results |
| tools/ | Map-processing utilities |

## Submit a change

1. Create a topic branch such as `fix/route-selection` from the latest main.
2. Make a focused change with tests and documentation where needed.
3. Run the commands below. If you cannot run a relevant check, explain why in the PR.
4. Push to your fork and open a pull request against `ohi07/SimuCity:main`. Link the related issue, describe the changes and include evidence (screenshots for UI changes, seeds/configuration for research).
5. Respond respectfully to review feedback. Maintainers review for correctness, reproducibility, maintainability and scope. There is no guarantee of a particular review time.

```bash
node --test web/src/roads.test.mjs
npm --prefix web run build
npm --prefix web run build:public
python -m pytest -q --ignore=tests/test_research.py
# Full research suite (CPU is enough for smoke tests):
python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
python -m pip install -e ".[research,test]"
python -m pytest -q
```

Use deterministic test fixtures, avoid live map requests in automated tests, and keep secrets, private location data, generated caches and large model checkpoints out of the repository. Do not expose the shared writable local simulator API to the internet.

## Research and data

Keep baseline and intervention demand, seeds, geometry, run lengths and metric definitions aligned. Report unfinished trips and collision records alongside delay or throughput. Describe assumptions, sample size and limitations. Never present synthetic estimates as observed traffic or navigation guidance. Keep attribution and document provenance and reuse rights for every external dataset. See [data licensing](DATA_LICENSE.md).

By submitting a contribution, you agree to distribute your original code and documentation under the repository's MIT license. Third-party data retains its original license. Please follow the [code of conduct](CODE_OF_CONDUCT.md). Thank you for helping build SimuCity.
