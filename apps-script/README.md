# Storing the answers

1. Create a new Google Sheet (for example "Dashboard SUS answers") with the account that will own the data.
2. In the Sheet: Extensions → Apps Script. Replace the editor's code with `Code.gs` from this folder and save.
3. Choose the function `setup` and press Run. Allow access when asked. The sheets "responses" and "summary" appear.
4. Deploy → New deployment → type "Web app". Execute as: Me. Who has access: Anyone. Deploy, and copy the web app URL
   (it ends in `/exec`).
5. Put that URL into `config.js` as `scriptUrl`, then commit and push.
6. Check it: open the live site, answer all ten statements and submit. A row appears in "responses" and "summary"
   counts it. Delete that row afterwards.

After changing `Code.gs`: Deploy → Manage deployments → edit → Version: New version, so the URL stays the same.

"responses" holds one row per respondent (`rid` is a random id kept in the respondent's browser). Someone who comes back
on the same browser and submits again replaces their own row; on another browser they count as a new respondent.
`q1`–`q10` are the raw answers (1 = strongly disagree, 5 = strongly agree); `sus` is the 0–100 score, worked out again
by the script. Rows with `test` TRUE are left out of "summary".
