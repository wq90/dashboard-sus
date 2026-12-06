# Ocean forecast dashboard: SUS survey

An online System Usability Scale questionnaire, plus one optional free comment, for the Red Sea and Arabian Gulf ocean
forecast dashboard (wind forecast maps, the two regions, 3D ocean visualization, waves and currents, FLEXPART
simulation). Static files served by GitHub Pages; the answers go to a Google Sheet through a Google Apps Script web app.

- `index.html`, `survey.css`, `survey.js`: the page.
- `config.js`: the version and the Apps Script's URL.
- `apps-script/`: the script that stores the answers, and how to set it up.

The ten statements are Brooke's standard SUS items with "system" replaced by "dashboard". All ten must be answered;
the comment is optional. Score: odd items (answer − 1), even items (5 − answer), sum × 2.5, giving 0–100.

## Put it online

1. Set up the Google Sheet and its script: `apps-script/README.md`. Copy the web app URL into `config.js`.
2. Create the GitHub repository and push this folder:

   ```
   git init
   git add .
   git commit -m "SUS survey"
   git branch -M main
   git remote add origin https://github.com/<user>/<repo>.git
   git push -u origin main
   ```
3. On GitHub: Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)`
   → Save. After a minute the site is at `https://<user>.github.io/<repo>/`.

## Try it

`python3 -m http.server 8000` in this folder, then open http://localhost:8000/?test=1

`?test=1` (or an empty `scriptUrl`) sends nothing and shows, after Submit, what would have been sent. Nothing is kept in the
browser: every visit starts with an empty form and every submission adds its own row, so several people can answer one
after another on the same computer.
