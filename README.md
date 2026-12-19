# UniHub

UniHub is a weekly assignment tracker for the square top half of a vertical monitor. It runs offline and keeps your data in the browser. No account or backend is required.

## Open the board

If you already have the built site, open `dist/index.html` in Chrome or Edge. All scripts, styles, icons and fonts are bundled in that one file.

To build it from a checkout, use Node.js 24 and npm.

```sh
npm ci
npm run build
```

The first week includes example assignments. Choose **assignments.csv → Remove examples** to clear them. Examples you edited are kept.

- Use **New assignment** or the **+** on a day to add a deadline. The week starts on Monday and uses local dates and times.
- Select an assignment to edit its title, date, time, severity, status or notes. Clear the time for an all-day deadline.
- Click a status directly on a card to switch between **To do**, **In progress** and **Complete**.
- Filter by status or by **Weekly**, **Assignment** and **Assessment**. Weekly is a severity label and does not create recurring tasks. Progress counts the whole week, including hidden cards.

## Classes

Open **Classes** in the header or **Manage classes** in the assignment editor to add, edit, hide or show a class. Choose an icon and a preset or custom color. Use the pencil to update the badge on all linked assignments. Select a class on an assignment or leave it as **No class**. Renaming updates the label on every linked assignment.

At the end of a semester, choose **Hide**. New assignments no longer offer that class, while existing assignments keep their class even when you edit them. Choose **Show** to make it available again.

## Where assignments are saved

UniHub saves all weeks in `assignments.csv` in browser storage. It uses the origin-private file system where available and stores a CSV File in IndexedDB when opening the HTML directly in Chrome. The board belongs to the current browser profile and site. The development URL and offline file have separate storage. Clearing site data can erase it.

Use the file menu to keep a copy outside your browser.

- **Download CSV** saves a snapshot of all weeks.
- **Auto-save to disk** writes a second copy to a file you select in a supported browser. It updates while the page stays open. Reconnect after closing or reloading. If you edited the file elsewhere, import those changes before connecting it again.
- **Import CSV** checks the file and asks before replacing the whole board. Disconnect the auto-saved copy first if one is active.

The CSV has a header row with `id,title,dueDate,dueTime,severity,status,notes,classId,className,classHidden,classColor,classIcon`. Assignment rows can reference a class by `classId`. Separate rows at the end use only the last five columns to store each class, including unused and hidden classes. Keep these rows when importing. Class colors use #RRGGBB. Older files still load, with a blue book for classes without a custom badge. Dates use `YYYY-MM-DD` and times use 24-hour `HH:MM`. Assignment IDs, times and notes are optional on import. CSV files are ignored by Git.

## Development

- `npm run dev` starts Vite locally.
- `npm test` checks date handling and CSV round-trips.
- `npm run test:ui` builds the standalone page and runs the browser tests using an installed copy of Chrome.
