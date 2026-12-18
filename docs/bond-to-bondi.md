# Bond to Bondi

[Open the lab](https://www.sntheaimaster.com/projects/bond-to-bondi) · [Python project](https://github.com/SN1604129/ai-interview-prep/tree/main/week-01-bond-to-bondi)

## Find the code

- The entry page and metadata are in `app/projects/bond-to-bondi/page.tsx`. The hero illustration is `public/bond-to-bondi.svg`. Run `node scripts/bondi-cover.mjs` to rebuild the PNG social preview after changing it.
- The browser loads four assets from `public/models/bond-to-bondi/`. The matching TypeScript types and equations are in `lib/bond-to-bondi/models.ts`.
- The components in `components/bond-to-bondi/` cover the lab shell and downloadable canvas, rent receipt and training replay, beach simulator and threshold game, polynomial fits and data story. The server-rendered project card appears on the home and projects pages.
- The rent receipt applies features in order and displays differences between rounded running totals. The order changes attribution in dollars but leaves the final estimate unchanged.
- The map plots published coordinates against a schematic coast. The summer demo assumes one-day rain is 0.6 times the two-day input and three-day rain is 1.2 times that input. The curve compares site-type averages with these same assumptions. The gauge shows the selected site.
- The threshold game uses actual spring test confusion matrices and rounds by largest remainders to draw 100 icons. Counts describe water samples, without individual health labels. The scenario is separate from live government forecasts.

## Update the data

Keep `ai-interview-prep` beside this site checkout. Set `SILO_EMAIL` in the environment for the initial Sydney Airport download. The Terrey Hills grid is public and requires no email. Run `make all` inside its `week-01-bond-to-bondi` directory first. Then run the following from the portfolio root.

```sh
cp ../ai-interview-prep/week-01-bond-to-bondi/web/models/*.json public/models/bond-to-bondi/
node scripts/check-bondi-exports.mjs
npm run test:content
npm run typecheck
npm run build
npm test
```

The optional parity check takes a different Python project directory as its first argument. It reads 40 reference predictions from the ignored local checks file and compares them with the browser functions. CI uses the committed exports alone. If the study dates change, review the split labels, explanatory copy, starting month in the parity check, chart domains and baseline comparison before publication.

Only published model files, summary counts and unlabelled pairs for the two scatter plots reach the website. The scenario controls and share image are local to the browser. Copy link uses the canonical project URL without visitor inputs.
