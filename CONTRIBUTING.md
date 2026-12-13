# Contributing

Use Node.js 24 and pnpm 11.1.3. Run `pnpm install --frozen-lockfile` and `pnpm check` at the repository root. Use `pnpm format` before committing.

Start from main. Open a focused issue with evidence, acceptance criteria and exclusions. Use a short branch such as feat/12-service-directions. Follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) for commits and PR titles. Example — `feat(map): show stops by direction`. Keep titles within 100 characters. Run `pnpm check:title "feat(map): show stops by direction"`.

Include verification evidence and limitations in the PR. Update English and Spanish READMEs together. Check translations manually. Never attach personal location histories. Keep discussion respectful and focused on reproducible evidence. The maintainer reviews and squash merges after CI passes.
