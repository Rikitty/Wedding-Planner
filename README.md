# Civil Wedding Planner & Expense Tracker

A static website version of `Civil_Wedding_Master_Expense_Tracker.xlsx`. It has no build step and no server, so it runs on GitHub Pages as is.

## Tabs

| Tab | From sheet | Notes |
|---|---|---|
| Dashboard | Dashboard | Progress, overdue counts, next deadline, spending totals, upcoming items |
| Timeline | Wedding Timeline | Days left and deadline status are calculated |
| Documents | Document Checklist | Same deadline logic; "Not Applicable" items are left out of the remaining count |
| Budget | Budget Tracker | Balance = estimation − downpayment; variance = planned − actual |
| Expenses | Master Cost | Balance = actual − paid; payment status is calculated |
| Guests | List of Guests | Bride, groom and personnel, with a confirmed column |
| Venues | Venue place | Venue links |
| Info | Important Info | Supreme Court wedding notes |

## Where the data lives

- `data.js` holds the starting data imported from the spreadsheet.
- Edits are saved in the browser's local storage on each device. They are not shared between devices or people.
- Use **Export backup** to download a `.json` copy, and **Import backup** to load it on another device.
- **Download CSV** saves the current tab so you can open it in Excel.
- **Reset** throws away the edits in that browser and reloads `data.js`.

## Deploy to GitHub Pages

1. Create a new repository on GitHub.
2. Push these files to the `main` branch.
3. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then select `main` and `/ (root)`.
4. The site appears at `https://<username>.github.io/<repo>/` after a minute or two.

A GitHub Pages site is public to anyone with the link, even when the repository is private (private-repo Pages needs a paid plan). The guest names and budget in `data.js` are visible to anyone who opens it.
